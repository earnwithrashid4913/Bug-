/**
 * Anime-MD Telegram Pairing Bridge (ESM)
 * Loads the original CommonJS Telegram pairing stack via createRequire and
 * starts it alongside Ultimate without replacing Ultimate's Baileys client.
 *
 * Env:
 *   TELEGRAM_ENABLED=true
 *   TELEGRAM_BOT_TOKEN=...
 *   TELEGRAM_OWNER_IDS=123456789,987654321
 *   TELEGRAM_PUBLIC_MODE=true|false
 *   TELEGRAM_PREMIUM_ONLY=true|false
 *   TELEGRAM_CONTROLLER_DB=./data/telegram-controllers.json
 */

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

let telegramController = null;
let telegramPairingManager = null;
let started = false;
let startAttempts = 0;
let retryTimer = null;

const TELEGRAM_RETRY_BASE_DELAY_MS = 5_000;
const TELEGRAM_RETRY_MAX_DELAY_MS = 5 * 60_000;
const TELEGRAM_RETRY_JITTER = 0.25;

function log(...args) {
  console.log('[TELEGRAM]', ...args);
}

function warn(...args) {
  console.warn('[TELEGRAM]', ...args);
}

function err(...args) {
  console.error('[TELEGRAM]', ...args);
}

function isAuthFailure(error) {
  const status = Number(error?.httpStatus || error?.telegramErrorCode || error?.response?.statusCode);
  return status === 401 || status === 403;
}

/**
 * Resolve the multi-file auth directory for a Telegram-paired session.
 * Snapshot may omit authDir on older builds; reconstruct from ownerId+number
 * or scan Session/telegram-pairings for a matching registered creds.json.
 */
function resolvePairedAuthDir(session, ownerId) {
  if (session?.authDir && fs.existsSync(session.authDir)) {
    return session.authDir;
  }

  const number = String(session?.number || session?.pairingNumber || '')
    .replace(/\D/g, '');
  const owner = String(ownerId || session?.ownerId || '').replace(/\D/g, '');

  // Canonical path used by TelegramPairingManager:
  //   Session/telegram-pairings/<telegramId>/<number>/
  const rootCandidates = [
    path.resolve(process.cwd(), 'Session', 'telegram-pairings'),
    path.resolve(process.cwd(), 'session', 'telegram-pairings'),
  ];

  for (const root of rootCandidates) {
    if (!fs.existsSync(root)) continue;

    if (owner && number) {
      const candidate = path.join(root, owner, number);
      if (fs.existsSync(path.join(candidate, 'creds.json'))) return candidate;
    }

    // Scan all controllers for this number
    if (number) {
      try {
        for (const tgId of fs.readdirSync(root)) {
          if (!/^\d+$/.test(tgId)) continue;
          const candidate = path.join(root, tgId, number);
          if (fs.existsSync(path.join(candidate, 'creds.json'))) return candidate;
        }
      } catch {}
    }

    // Last resort: newest directory that has a registered-looking creds.json
    try {
      let best = null;
      let bestMtime = 0;
      for (const tgId of fs.readdirSync(root)) {
        const tgPath = path.join(root, tgId);
        if (!fs.statSync(tgPath).isDirectory()) continue;
        for (const num of fs.readdirSync(tgPath)) {
          const dir = path.join(tgPath, num);
          const credsFile = path.join(dir, 'creds.json');
          if (!fs.existsSync(credsFile)) continue;
          try {
            const st = fs.statSync(credsFile);
            const raw = JSON.parse(fs.readFileSync(credsFile, 'utf8'));
            if (raw && (raw.registered || raw.me || raw.noiseKey) && st.mtimeMs >= bestMtime) {
              best = dir;
              bestMtime = st.mtimeMs;
            }
          } catch {}
        }
      }
      if (best) return best;
    } catch {}
  }
  return null;
}

/**
 * Copy a successfully paired multi-file auth directory into the main
 * ./Session folder used by startAnime / useMultiFileAuthState, then trigger
 * a main-client reconnect so commands start working.
 */
/**
 * Force the live pairing socket to write its credentials to disk. The main bot
 * can reset its Session folder while a pairing socket is open, so a socket may
 * hold registered creds in memory that never reached creds.json.
 */
async function flushPairedCredentials(number) {
  const digits = String(number || '').replace(/\D/g, '');
  if (!digits || !telegramPairingManager) return false;
  try {
    const live = telegramPairingManager.activeSessionsForNumber?.(digits)
      || telegramPairingManager.findSessionByNumber?.(digits)
      || null;
    const save = live?.authState?.saveCreds;
    if (typeof save !== 'function') return false;
    if (live.authDir) fs.mkdirSync(live.authDir, { recursive: true, mode: 0o700 });
    await save();
    log('promote: flushed live pairing credentials to disk');
    return true;
  } catch (e) {
    warn('promote: credential flush failed:', e?.message || e);
    return false;
  }
}

/**
 * Pairing fallback: when the promoted credentials cannot take over the main
 * Session, run the command pipeline on the just-linked socket instead. The
 * account then still answers commands (the exact bug where a second paired
 * number stayed silent).
 */
async function bindLinkedSocketFallback(session, ownerId, reason) {
  const digits = String(session?.number || '').replace(/\D/g, '');
  if (!digits) {
    warn('linked fallback: no number on the session snapshot — cannot bind');
    return false;
  }

  const live = telegramPairingManager?.activeSessionsForNumber?.(digits)
    || telegramPairingManager?.findSessionByNumber?.(digits)
    || null;
  const socket = live?.socket || session?.socket || null;
  if (!socket) {
    warn(`linked fallback: no live socket found for ${digits} (reason: ${reason}) — restart the bot to restore this session`);
    return false;
  }

  try {
    const mod = await import('../index.js');
    if (typeof mod.bindLinkedSocket !== 'function') {
      warn('linked fallback: index.js does not export bindLinkedSocket — commands stay off for', digits);
      return false;
    }
    const bound = mod.bindLinkedSocket(socket, `linked:${digits}`);
    if (bound) {
      log(`linked fallback: commands now run on the linked socket for ${digits} (promote result: ${reason})`);
    } else {
      warn('linked fallback: bindLinkedSocket returned false for', digits);
    }
    return bound;
  } catch (error) {
    warn('linked fallback failed (exact error):', error?.stack || error?.message || error);
    return false;
  }
}

async function promotePairedSessionToMain(session, ownerId) {
  // After 515, saveCreds may still be flushing — retry a few times, and ask
  // the live socket to flush so a slow disk never loses the linked device.
  let srcDir = null;
  for (let attempt = 1; attempt <= 10; attempt++) {
    if (attempt === 1 || attempt === 4) {
      await flushPairedCredentials(session?.number);
    }
    srcDir = resolvePairedAuthDir(session, ownerId);
    if (srcDir && fs.existsSync(path.join(srcDir, 'creds.json'))) break;
    warn(`promote: authDir not ready (attempt ${attempt}/10) — waiting 1.5s`);
    await new Promise((r) => setTimeout(r, 1500));
  }

  if (!srcDir || !fs.existsSync(srcDir)) {
    warn('promote: no authDir on session snapshot and could not locate telegram-pairings creds — the linked device stays on the pairing socket only');
    return 'no-creds-dir';
  }

  const credsPath = path.join(srcDir, 'creds.json');
  if (!fs.existsSync(credsPath)) {
    warn('promote: creds.json missing in', srcDir);
    return 'no-creds-dir';
  }

  let creds;
  try {
    creds = JSON.parse(fs.readFileSync(credsPath, 'utf8'));
  } catch (e) {
    warn('promote: could not parse creds.json (exact error):', e?.message || e);
    return 'bad-creds';
  }
  if (!creds || (!creds.me && !creds.registered && !creds.noiseKey)) {
    warn('promote: creds do not look registered yet, skipping');
    return 'not-registered';
  }

  const mainSessionDir = path.resolve(process.cwd(), 'Session');
  if (!fs.existsSync(mainSessionDir)) {
    fs.mkdirSync(mainSessionDir, { recursive: true });
  }

  // Avoid promoting over an already-registered main session for a different number
  // unless the main one is empty / unregistered.
  const mainCredsPath = path.join(mainSessionDir, 'creds.json');
  if (fs.existsSync(mainCredsPath)) {
    try {
      const mainCreds = JSON.parse(fs.readFileSync(mainCredsPath, 'utf8'));
      if (mainCreds?.registered && mainCreds?.me?.id) {
        const mainNum = String(mainCreds.me.id).split(':')[0].split('@')[0];
        const newNum = String(creds.me?.id || session?.number || '').split(':')[0].split('@')[0];
        if (mainNum && newNum && mainNum === newNum) {
          log('promote: main Session already has this number — refreshing files only');
        } else if (mainNum && newNum && mainNum !== newNum) {
          log('promote: main Session is for a different number; leaving telegram-pairings copy as secondary (not overwriting main)');
          return 'different-number';
        }
      }
    } catch {}
  }

  const files = fs.readdirSync(srcDir);
  let copied = 0;
  for (const name of files) {
    if (name.includes('..') || name.includes('/') || name.includes('\\')) continue;
    const from = path.join(srcDir, name);
    const to = path.join(mainSessionDir, name);
    try {
      const st = fs.statSync(from);
      if (!st.isFile()) continue;
      fs.copyFileSync(from, to);
      copied++;
    } catch (e) {
      warn('promote copy failed for', name, e.message);
    }
  }
  log(`promote: copied ${copied} file(s) from ${srcDir} → ${mainSessionDir}`);

  // CRITICAL: close Telegram pairing sockets for this number BEFORE main client
  // connects with the same credentials — otherwise WhatsApp returns 440 REPLACED.
  try {
    if (telegramPairingManager && typeof telegramPairingManager.findSessionByNumber === 'function') {
      const num = String(session?.number || '').replace(/\D/g, '');
      // activeSessionsForNumber() returns ONE session (not a list). Wrapping it
      // in an array keeps the loop iterable; before this fix the loop threw
      // "sessions is not iterable", the pairing socket was never suspended,
      // and the main client then connected with the same credentials — WhatsApp
      // answered 440 REPLACED / 401 and the freshly linked device was lost.
      const candidate = num
        ? (telegramPairingManager.activeSessionsForNumber?.(num) || telegramPairingManager.findSessionByNumber?.(num) || null)
        : null;
      const sessions = Array.isArray(candidate) ? candidate.filter(Boolean) : [candidate].filter(Boolean);
      for (const s of sessions) {
        try {
          if (s && typeof telegramPairingManager.suspendSocket === 'function') {
            telegramPairingManager.suspendSocket(s);
            log('promote: suspended pairing socket for', s.number || num);
          } else if (s?.socket) {
            s.closeExpected = true;
            try { s.socket.end?.(); } catch {}
            try { s.socket.ws?.close?.(); } catch {}
            s.socket = undefined;
            log('promote: closed pairing socket for', s.number || num);
          }
        } catch (e) {
          warn('promote: close pairing socket error:', e?.message || e);
        }
      }
    }
  } catch (e) {
    warn('promote: pairing socket shutdown error:', e?.message || e);
  }

  // Give Baileys a moment to finish any pending saveCreds (esp. after 515), then restart main client.
  setTimeout(() => {
    try {
      import('../index.js').then((mod) => {
        if (typeof mod.startAnime === 'function') {
          log('promote: restarting main WhatsApp client (startAnime) with promoted session...');
          global._animeNoSessionLogged = false;
          mod.startAnime().catch((e) => warn('startAnime after promote failed:', e?.message || e));
        } else {
          warn('promote: startAnime not exported — restart the process manually');
        }
      }).catch((e) => warn('promote: could not import startAnime:', e?.message || e));
    } catch (e) {
      warn('promote restart error:', e?.message || e);
    }
  }, 2500);

  return 'promoted';
}

function telegramStartRetryDelay(attempt) {
  const exponent = Math.min(Math.max(0, attempt - 1), 6);
  const base = Math.min(TELEGRAM_RETRY_BASE_DELAY_MS * 2 ** exponent, TELEGRAM_RETRY_MAX_DELAY_MS);
  const unit = Math.random();
  return Math.max(1_000, Math.round(base * (1 + ((unit * 2 - 1) * TELEGRAM_RETRY_JITTER))));
}

/**
 * Start the original Anime-MD Telegram pairing system.
 * Safe to call multiple times — only one live instance is kept.
 * Failures never throw out of this function (Ultimate must stay up).
 */
export async function startTelegramPairing(options = {}) {
  if (started && telegramController) {
    log('already running');
    return { ok: true, already: true };
  }

  let config;
  try {
    ({ config } = require('./config.cjs'));
  } catch (e) {
    err('failed to load telegram/config.js:', e.message);
    return { ok: false, error: e.message };
  }

  if (!config.telegramEnabled) {
    log('disabled — set TELEGRAM_ENABLED=true plus TELEGRAM_BOT_TOKEN and TELEGRAM_OWNER_IDS');
    return { ok: false, reason: 'disabled' };
  }
  if (!config.telegramBotToken) {
    err('TELEGRAM_BOT_TOKEN missing — get a token from @BotFather');
    return { ok: false, reason: 'missing_token' };
  }
  if (!config.telegramOwnerIds.length) {
    err('TELEGRAM_OWNER_IDS empty — add at least one numeric Telegram user id');
    return { ok: false, reason: 'missing_owners' };
  }

  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    fs.mkdirSync(config.authDir, { recursive: true });
  } catch (e) {
    warn('could not ensure data/auth dirs:', e.message);
  }

  let TelegramController;
  let TelegramControllerStore;
  let TelegramPairingManager;

  try {
    ({ TelegramController } = require('./from-anime-md/telegram-controller.cjs'));
    ({ TelegramControllerStore } = require('./from-anime-md/telegram-controllers.cjs'));
    ({ TelegramPairingManager } = require('./from-anime-md/telegram-pairing-manager.cjs'));
  } catch (e) {
    err('failed to load pairing modules:', e.message);
    return { ok: false, error: e.message };
  }

  try {
    telegramPairingManager = new TelegramPairingManager({
      authDir: config.authDir,
      // Isolated pairing sockets — do not attach Ultimate plugins here.
      // Pairing credentials land under Session/telegram-pairings/<tgId>/<number>/.
      onSocket: async (socket) => {
        try {
          const me = socket?.user?.id || socket?.authState?.creds?.me?.id || 'unknown';
          log('paired socket ready:', String(me).split(':')[0]);
          // Optional: notify Ultimate host that a new session exists
          if (typeof options.onPairedSocket === 'function') {
            await options.onPairedSocket(socket).catch(() => {});
          }
        } catch (e) {
          warn('onSocket handler error:', e.message);
        }
      }
    });

    telegramController = new TelegramController({
      token: config.telegramBotToken,
      owners: config.telegramOwnerIds,
      controllerStore: new TelegramControllerStore(config.telegramControllerDbPath),
      pairing: {
        requestPairing: (ownerId, number, opts) => telegramPairingManager.requestPairing(ownerId, number, opts),
        cancelPairing: (ownerId, number, opts) => telegramPairingManager.cancelPairing(ownerId, number, opts),
        getStatus: (ownerId) => telegramPairingManager.snapshot(ownerId),
        statusOf: (ownerId, number, opts) => telegramPairingManager.statusOf(ownerId, number, opts),
        listSessions: (ownerId) => telegramPairingManager.listSessions(ownerId),
        listAllSessions: async () => telegramPairingManager.listAllSessions(),
        stopSession: (ownerId, number, opts) => telegramPairingManager.stopSession(ownerId, number, opts),
        restartSession: (ownerId, number, opts) => telegramPairingManager.restartSession(ownerId, number, opts),
        queuedPairingCount: () => telegramPairingManager.queuedPairingCount()
      },
      startImage: config.telegramStartImage,
      connectedImage: config.telegramConnectedImage,
      publicMode: config.telegramPublicMode,
      premiumOnly: config.telegramPremiumOnly,
      requiredChannels: config.telegramRequiredChannels,
      sessionLimit: telegramPairingManager.limits?.maxSessionsPerController || 5,
      codeSource: telegramPairingManager.codeSourceLabel || 'baileys',
      commandPrefix: process.env.PREFIX || '.',
      activityLogger: (event) => {
        if (event) log('activity:', event.type || event);
      }
    });

    telegramPairingManager.onConnected = async (ownerId, session, socket) => {
      log('session connected:', ownerId, session?.number || session?.id, 'authDir:', session?.authDir || '(resolve later)');
      await telegramController?.notifySessionConnected?.(ownerId, session).catch(() => {});

      // Promote Telegram-paired credentials into the main Session/ folder so
      // Ultimate's primary Baileys client (startAnime) can use them.
      // Wait briefly so post-link 515 saveCreds can finish writing to disk.
      // When the promotion cannot happen (main Session already owns another
      // number, creds missing, any error) fall back to running commands on the
      // linked socket, so the paired account is never silent.
      setTimeout(async () => {
        let result = 'error';
        try {
          result = await promotePairedSessionToMain(session, ownerId);
        } catch (e) {
          warn('promote to main Session failed (exact error):', e?.stack || e?.message || e);
          result = 'error';
        }
        if (result !== 'promoted') {
          await bindLinkedSocketFallback(session, ownerId, result || 'unknown');
        }
      }, 2000);
    };
    telegramPairingManager.onDisconnected = async (ownerId, session, classification) => {
      log('session disconnected:', ownerId, session?.number || session?.id, classification);
      await telegramController?.notifySessionDisconnected?.(ownerId, session, classification).catch(() => {});
    };
    telegramPairingManager.onCodeExpired = async (ownerId, session) => {
      log('code expired:', ownerId, session?.number || session?.id);
      await telegramController?.notifyCodeExpired?.(ownerId, session).catch(() => {});
    };

    started = true;
    void startTelegramWithRetry();
    return { ok: true };
  } catch (e) {
    err('initialization failed:', e.message);
    started = false;
    telegramController = null;
    telegramPairingManager = null;
    return { ok: false, error: e.message };
  }
}

async function startTelegramWithRetry() {
  if (!telegramController) return;
  try {
    await telegramController.start();
    startAttempts = 0;
    log('controller online');
    await telegramPairingManager?.restore?.().catch((error) => {
      warn('session restore:', error.message);
    });
  } catch (error) {
    if (isAuthFailure(error)) {
      err('Telegram auth failed (401/403) — check TELEGRAM_BOT_TOKEN. Not retrying.');
      return;
    }
    startAttempts += 1;
    const delay = telegramStartRetryDelay(startAttempts);
    warn(`start failed (attempt ${startAttempts}): ${error.message} — retry in ${Math.round(delay / 1000)}s`);
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void startTelegramWithRetry();
    }, delay);
  }
}

export async function stopTelegramPairing() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  try {
    telegramController?.stop?.();
  } catch {}
  try {
    await telegramPairingManager?.shutdown?.();
  } catch {}
  telegramController = null;
  telegramPairingManager = null;
  started = false;
  log('stopped');
}

export function getTelegramStatus() {
  return {
    started,
    hasController: Boolean(telegramController),
    hasManager: Boolean(telegramPairingManager),
    socketCount: telegramPairingManager?.socketCount?.() ?? 0
  };
}

export default { startTelegramPairing, stopTelegramPairing, getTelegramStatus };
