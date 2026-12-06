import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { WASocket } from "@whiskeysockets/baileys";
import type { PairAttempt, PairStatus } from "@/lib/types";
import { config } from "../config";
import { ApiError } from "../http";
import { hashPhone, parsePhone } from "../phone";
import { notifyChange, recordPairing } from "../stats";

type Baileys = typeof import("@whiskeysockets/baileys");

interface Session {
  id: string;
  dir: string;
  origin: "pairing" | "restored";
  status: PairStatus;
  phoneHash: string;
  maskedPhone: string;
  /** Cleared as soon as the pairing code has been requested. */
  phoneDigits: string | null;
  code: string | null;
  error: { code: string; message: string } | null;
  deadline: number | null;
  createdAt: number;
  endedAt: number | null;
  ip: string;
  sock: WASocket | null;
  connecting: boolean;
  codeRequested: boolean;
  retries: number;
  counted: boolean;
  timers: { deadline?: NodeJS.Timeout; reconnect?: NodeJS.Timeout };
}

interface ManagerState {
  sessions: Map<string, Session>;
  lastAttempt: Map<string, number>;
  sweeper: NodeJS.Timeout | null;
  restored: boolean;
  version: { value: [number, number, number]; at: number } | null;
  baileys: Promise<Baileys> | null;
  shuttingDown: boolean;
}

const MAX_RETRIES = 8;
const PURGE_AFTER_MS = 10 * 60_000;
const SESSION_NAME = /^[a-f0-9]{24}$/;
const PAIRING: PairStatus[] = ["starting", "code_ready", "linking"];
const LIVE: PairStatus[] = ["connected", "reconnecting"];

const g = globalThis as typeof globalThis & { __amdPairing?: ManagerState };

function log(msg: string): void {
  console.log(`[web-pairing] ${msg}`);
}

const isPairing = (s: Session) => PAIRING.includes(s.status);
const isLive = (s: Session) => LIVE.includes(s.status);

function state(): ManagerState {
  if (!g.__amdPairing) {
    g.__amdPairing = {
      sessions: new Map(),
      lastAttempt: new Map(),
      sweeper: null,
      restored: false,
      version: null,
      baileys: null,
      shuttingDown: false,
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
  }
  const st = g.__amdPairing;
  if (!st.sweeper) {
    st.sweeper = setInterval(sweep, 60_000);
    st.sweeper.unref();
  }
  return st;
}

function sweep(): void {
  const st = state();
  const now = Date.now();
  for (const [id, s] of st.sessions) {
    if (!isPairing(s) && !isLive(s) && s.endedAt && now - s.endedAt > PURGE_AFTER_MS) st.sessions.delete(id);
  }
  for (const [hash, at] of st.lastAttempt) {
    if (now - at > config.phoneCooldownMs) st.lastAttempt.delete(hash);
  }
}

function loadBaileys(): Promise<Baileys> {
  const st = state();
  st.baileys ??= import("@whiskeysockets/baileys").catch((err) => {
    st.baileys = null;
    throw err;
  });
  return st.baileys;
}

async function waVersion(b: Baileys): Promise<[number, number, number] | undefined> {
  const st = state();
  if (st.version && Date.now() - st.version.at < 3_600_000) return st.version.value;
  try {
    const { version } = await b.fetchLatestBaileysVersion({ signal: AbortSignal.timeout(5000) });
    st.version = { value: version, at: Date.now() };
    return version;
  } catch {
    return st.version?.value; // fall back to the version bundled with Baileys
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function formatCode(raw: string): string {
  return raw.length === 8 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
}

function setStatus(s: Session, status: PairStatus): void {
  if (s.status === status) return;
  s.status = status;
  notifyChange();
}

function setDeadline(s: Session, ms: number): void {
  clearTimeout(s.timers.deadline);
  s.deadline = Date.now() + ms;
  s.timers.deadline = setTimeout(() => onDeadline(s), ms);
  s.timers.deadline.unref();
}

function clearTimers(s: Session): void {
  clearTimeout(s.timers.deadline);
  clearTimeout(s.timers.reconnect);
  s.timers = {};
  s.deadline = null;
}

function detachSocket(s: Session): void {
  const sock = s.sock;
  s.sock = null;
  try {
    sock?.end(undefined);
  } catch {
    /* socket already closed */
  }
}

function removeDir(s: Session): void {
  fs.rm(s.dir, { recursive: true, force: true }).catch(() => undefined);
}

/** Ends a pairing attempt in a terminal state, releasing sockets and temporary files. */
function finish(s: Session, status: "failed" | "expired" | "cancelled", error?: Session["error"]): void {
  if (!isPairing(s)) return;
  clearTimers(s);
  detachSocket(s);
  s.phoneDigits = null;
  s.code = null;
  s.error = error ?? null;
  s.endedAt = Date.now();
  removeDir(s);
  setStatus(s, status);
  if (status !== "cancelled") {
    log(`attempt ${s.id.slice(0, 6)} (${s.maskedPhone}) ${status}${error ? `: ${error.code}` : ""}`);
    recordPairing("failure").catch(() => undefined);
  }
}

function removeSession(s: Session, reason: string): void {
  clearTimers(s);
  detachSocket(s);
  s.endedAt = Date.now();
  removeDir(s);
  state().sessions.delete(s.id);
  log(`session ${s.id.slice(0, 6)} removed: ${reason}`);
  notifyChange();
}

function onDeadline(s: Session): void {
  if (s.status === "starting") {
    finish(s, "failed", { code: "TIMEOUT", message: "WhatsApp did not respond in time. Please try again." });
  } else if (s.status === "code_ready") {
    finish(s, "expired", { code: "CODE_EXPIRED", message: "The pairing code expired. Request a new one." });
  } else if (s.status === "linking") {
    finish(s, "failed", { code: "LINK_TIMEOUT", message: "Linking did not complete in time. Please try again." });
  }
}

function accountOf(sock: WASocket): string | null {
  const id = sock.user?.id;
  return id ? (id.split("@")[0]?.split(":")[0] ?? null) : null;
}

async function requestCode(s: Session, sock: WASocket): Promise<void> {
  const digits = s.phoneDigits;
  s.codeRequested = true;
  if (!digits) return;
  try {
    const raw = await withTimeout(sock.requestPairingCode(digits), 20_000);
    if (s.sock !== sock || s.status !== "starting") return;
    s.phoneDigits = null;
    s.code = formatCode(raw);
    setStatus(s, "code_ready");
    setDeadline(s, config.codeTtlMs);
    log(`code issued for attempt ${s.id.slice(0, 6)} (${s.maskedPhone})`);
  } catch {
    if (s.sock === sock) {
      finish(s, "failed", {
        code: "CODE_REQUEST_FAILED",
        message: "Could not generate a pairing code. Check the number and try again.",
      });
    }
  }
}

function onOpen(s: Session, sock: WASocket): void {
  clearTimeout(s.timers.deadline);
  s.deadline = null;
  s.retries = 0;
  s.code = null;
  s.phoneDigits = null;
  s.error = null;
  const account = accountOf(sock);
  const firstLink = s.origin === "pairing" && !s.counted;
  setStatus(s, "connected");
  if (account) {
    s.phoneHash = hashPhone(account);
    // One account must never hold two live sessions.
    for (const other of state().sessions.values()) {
      if (other !== s && other.phoneHash === s.phoneHash && (isLive(other) || other.origin === "restored")) {
        removeSession(other, "replaced by a newer link for the same account");
      }
    }
  }
  if (firstLink) {
    s.counted = true;
    log(`attempt ${s.id.slice(0, 6)} (${s.maskedPhone}) linked successfully`);
    recordPairing("success").catch(() => undefined);
  }
}

function scheduleReconnect(s: Session, delayMs: number): void {
  clearTimeout(s.timers.reconnect);
  s.timers.reconnect = setTimeout(() => {
    connect(s).catch(() => handleConnectFailure(s));
  }, delayMs);
  s.timers.reconnect.unref();
}

function handleConnectFailure(s: Session): void {
  if (isPairing(s) && s.status !== "linking") {
    finish(s, "failed", { code: "CONNECT_FAILED", message: "Could not reach WhatsApp. Please try again." });
    return;
  }
  retryOrGiveUp(s);
}

function retryOrGiveUp(s: Session): void {
  if (s.status === "failed" || s.status === "cancelled" || s.status === "expired") return;
  s.retries += 1;
  if (s.retries > MAX_RETRIES) {
    if (s.status === "linking") {
      finish(s, "failed", { code: "LINK_FAILED", message: "Connection dropped while linking. Please try again." });
    } else {
      clearTimers(s);
      detachSocket(s);
      s.endedAt = Date.now();
      setStatus(s, "disconnected");
      log(`session ${s.id.slice(0, 6)} gave up reconnecting`);
    }
    return;
  }
  if (s.status !== "linking") setStatus(s, "reconnecting");
  scheduleReconnect(s, Math.min(30_000, 1_500 * 2 ** s.retries));
}

function onClose(s: Session, sock: WASocket, error: unknown): void {
  s.sock = null;
  try {
    sock.end(undefined);
  } catch {
    /* already closed */
  }
  const statusCode = (error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
  void loadBaileys().then(({ DisconnectReason }) => {
    if (s.sock || (!isPairing(s) && !isLive(s))) return; // already handled / replaced
    if (statusCode === DisconnectReason.loggedOut) {
      if (isPairing(s)) {
        finish(s, "failed", { code: "REJECTED", message: "WhatsApp rejected the link request. Please try again." });
      } else {
        removeSession(s, "device was unlinked from WhatsApp");
      }
    } else if (statusCode === DisconnectReason.restartRequired) {
      // Normal step right after the user enters the pairing code: reopen on the same credentials.
      if (s.status === "starting" || s.status === "code_ready") {
        setStatus(s, "linking");
        setDeadline(s, config.linkTimeoutMs);
      }
      scheduleReconnect(s, 250);
    } else if (s.status === "starting" || s.status === "code_ready") {
      finish(s, "failed", { code: "CONNECTION_LOST", message: "Connection to WhatsApp was lost. Please try again." });
    } else if (statusCode === DisconnectReason.connectionReplaced) {
      clearTimers(s);
      s.endedAt = Date.now();
      setStatus(s, "disconnected");
      log(`session ${s.id.slice(0, 6)} replaced by another connection`);
    } else {
      retryOrGiveUp(s);
    }
  });
}

async function connect(s: Session): Promise<void> {
  if (s.connecting || s.sock) return;
  s.connecting = true;
  try {
    const b = await loadBaileys();
    const pino = (await import("pino")).default;
    const logger = pino({ level: config.logLevel });
    const { state: auth, saveCreds } = await b.useMultiFileAuthState(s.dir);
    if (!isPairing(s) && !isLive(s)) return; // cancelled while loading
    const version = await waVersion(b);
    const sock = b.makeWASocket({
      ...(version ? { version } : {}),
      logger,
      auth: { creds: auth.creds, keys: b.makeCacheableSignalKeyStore(auth.keys, logger) },
      browser: ["ANIME-MD", "Chrome", "122.0.0"],
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
      connectTimeoutMs: 30_000,
    });
    s.sock = sock;
    sock.ev.on("creds.update", () => {
      saveCreds().catch(() => undefined);
    });
    sock.ev.on("connection.update", (u) => {
      if (s.sock !== sock) return; // stale socket from a previous generation
      if (u.qr && s.status === "starting" && !s.codeRequested && !sock.authState.creds.registered) {
        void requestCode(s, sock);
      }
      if (u.isNewLogin && isPairing(s)) {
        setStatus(s, "linking");
        setDeadline(s, config.linkTimeoutMs);
      }
      if (u.connection === "open") onOpen(s, sock);
      if (u.connection === "close") onClose(s, sock, u.lastDisconnect?.error);
    });
  } finally {
    s.connecting = false;
  }
}

function newSession(partial: Pick<Session, "origin" | "status" | "phoneHash" | "maskedPhone" | "ip"> & { id?: string }): Session {
  const id = partial.id ?? randomBytes(12).toString("hex");
  return {
    id,
    dir: path.join(config.sessionDir, id),
    origin: partial.origin,
    status: partial.status,
    phoneHash: partial.phoneHash,
    maskedPhone: partial.maskedPhone,
    phoneDigits: null,
    code: null,
    error: null,
    deadline: null,
    createdAt: Date.now(),
    endedAt: null,
    ip: partial.ip,
    sock: null,
    connecting: false,
    codeRequested: false,
    retries: 0,
    counted: false,
    timers: {},
  };
}

function toPublic(s: Session): PairAttempt {
  return {
    id: s.id,
    status: s.status,
    maskedPhone: s.maskedPhone,
    code: s.status === "code_ready" ? s.code : null,
    expiresAt: isPairing(s) ? s.deadline : null,
    error: s.error,
  };
}

/** Starts a real Baileys pairing attempt after validating and de-duplicating the request. */
export async function startPairing(input: { country: unknown; number: unknown; ip: string }): Promise<PairAttempt> {
  const st = state();
  const phone = parsePhone(input.country, input.number);

  let active = 0;
  let live = 0;
  let ipActive = 0;
  for (const s of st.sessions.values()) {
    if (isPairing(s)) {
      active++;
      if (s.ip === input.ip) ipActive++;
      if (s.phoneHash === phone.hash) {
        throw new ApiError(409, "PAIRING_IN_PROGRESS", "A pairing request for this number is already in progress.");
      }
    } else if (isLive(s)) {
      live++;
      if (s.phoneHash === phone.hash) {
        throw new ApiError(409, "ALREADY_LINKED", "This number is already linked to ANIME-MD.");
      }
    }
  }
  const last = st.lastAttempt.get(phone.hash);
  if (last && Date.now() - last < config.phoneCooldownMs) {
    const wait = Math.ceil((config.phoneCooldownMs - (Date.now() - last)) / 1000);
    throw new ApiError(429, "COOLDOWN", `Please wait ${wait}s before requesting another code for this number.`, wait);
  }
  if (ipActive >= config.maxActivePerIp) {
    throw new ApiError(429, "TOO_MANY_ACTIVE", "You already have pairing requests in progress.", 30);
  }
  if (active >= config.maxActivePairings) {
    throw new ApiError(503, "BUSY", "The pairing service is busy right now. Please try again shortly.", 15);
  }
  if (live >= config.maxLiveSessions) {
    throw new ApiError(503, "CAPACITY", "The service has reached its session capacity.");
  }

  const s = newSession({ origin: "pairing", status: "starting", phoneHash: phone.hash, maskedPhone: phone.masked, ip: input.ip });
  s.phoneDigits = phone.digits;
  st.sessions.set(s.id, s);
  st.lastAttempt.set(phone.hash, Date.now());
  setDeadline(s, config.startTimeoutMs);
  notifyChange();
  log(`attempt ${s.id.slice(0, 6)} started for ${s.maskedPhone}`);

  connect(s).catch(() => handleConnectFailure(s));
  return toPublic(s);
}

export function getAttempt(id: string): PairAttempt | null {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  const s = state().sessions.get(id);
  return s ? toPublic(s) : null;
}

export function cancelAttempt(id: string): PairAttempt | null {
  if (!SESSION_NAME.test(id)) return null;
  const s = state().sessions.get(id);
  if (!s) return null;
  finish(s, "cancelled");
  return toPublic(s);
}

export function getCounts(): { activePairings: number; connectedSessions: number } {
  let activePairings = 0;
  let connectedSessions = 0;
  for (const s of state().sessions.values()) {
    if (isPairing(s)) activePairings++;
    else if (s.status === "connected" && s.sock) connectedSessions++;
  }
  return { activePairings, connectedSessions };
}

/** Reopens previously linked sessions from disk after a restart (credentials are preserved). */
export async function restoreSessions(): Promise<void> {
  const st = state();
  if (st.restored) return;
  st.restored = true;
  let names: string[];
  try {
    names = await fs.readdir(config.sessionDir);
  } catch {
    return;
  }
  let delay = 0;
  let restored = 0;
  for (const name of names) {
    if (!SESSION_NAME.test(name)) continue;
    const dir = path.join(config.sessionDir, name);
    try {
      const creds = JSON.parse(await fs.readFile(path.join(dir, "creds.json"), "utf8")) as {
        registered?: boolean;
        me?: { id?: string };
      };
      const account = creds.me?.id?.split("@")[0]?.split(":")[0];
      if (!creds.registered || !account) throw new Error("not registered");
      if (!config.restoreSessions || restored >= config.maxLiveSessions) continue;
      const s = newSession({
        id: name,
        origin: "restored",
        status: "reconnecting",
        phoneHash: hashPhone(account),
        maskedPhone: "restored",
        ip: "local",
      });
      st.sessions.set(name, s);
      restored++;
      delay += 1_500;
      scheduleReconnect(s, delay);
    } catch {
      // Unfinished/abandoned pairing leftovers are safe to delete; only inside our own folder.
      await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
  if (restored) log(`restoring ${restored} saved session(s)`);
}

function shutdown(): void {
  const st = state();
  if (st.shuttingDown) return;
  st.shuttingDown = true;
  for (const s of st.sessions.values()) {
    clearTimers(s);
    detachSocket(s); // closes the socket without logging the device out
  }
}
