import { createHash } from "node:crypto";
import { config } from "./config";

interface Counters {
  totalVisitors: number;
  successful: number;
  failed: number;
}

interface StatsState {
  presence: Map<string, number>;
  known: Set<string>;
  listeners: Set<() => void>;
  counters: Counters | null;
  countersAt: number;
  refreshing: Promise<void> | null;
  sweeper: NodeJS.Timeout | null;
}

const MAX_PRESENCE = 20_000;
const MAX_KNOWN = 100_000;
const COUNTER_TTL_MS = 10_000;
const BOT_UA =
  /bot|crawl|spider|slurp|curl|wget|python|httpclient|headless|lighthouse|preview|monitor|uptime|scrapy|axios|node-fetch|go-http|java\//i;

const g = globalThis as typeof globalThis & { __amdStats?: StatsState };

function state(): StatsState {
  if (!g.__amdStats) {
    g.__amdStats = {
      presence: new Map(),
      known: new Set(),
      listeners: new Set(),
      counters: null,
      countersAt: 0,
      refreshing: null,
      sweeper: null,
    };
  }
  const s = g.__amdStats;
  if (!s.sweeper) {
    s.sweeper = setInterval(() => {
      const cutoff = Date.now() - config.presenceTimeoutMs;
      let changed = false;
      for (const [id, seen] of s.presence) {
        if (seen < cutoff) {
          s.presence.delete(id);
          changed = true;
        }
      }
      if (changed) notifyChange();
    }, 10_000);
    s.sweeper.unref();
  }
  return s;
}

export function onChange(listener: () => void): () => void {
  const s = state();
  s.listeners.add(listener);
  return () => s.listeners.delete(listener);
}

export function notifyChange(): void {
  for (const l of state().listeners) l();
}

export function isBot(userAgent: string | null): boolean {
  return !userAgent || BOT_UA.test(userAgent);
}

export function activeUsers(): number {
  const s = state();
  const cutoff = Date.now() - config.presenceTimeoutMs;
  let n = 0;
  for (const seen of s.presence.values()) if (seen >= cutoff) n++;
  return n;
}

/** Records a heartbeat from a genuine browser. One random browser id counts once. */
export async function recordPresence(browserId: string, userAgent: string | null): Promise<boolean> {
  if (isBot(userAgent)) return false;
  const s = state();
  const hash = createHash("sha256").update(browserId).digest("hex");
  if (!s.presence.has(hash) && s.presence.size >= MAX_PRESENCE) return false;
  const isNewActive = !s.presence.has(hash);
  s.presence.set(hash, Date.now());
  if (isNewActive) notifyChange();

  if (!s.known.has(hash)) {
    if (s.known.size >= MAX_KNOWN) s.known.clear();
    s.known.add(hash);
    try {
      const [{ db }, { visitors }] = await Promise.all([import("@/db"), import("@/db/schema")]);
      const inserted = await db.insert(visitors).values({ idHash: hash }).onConflictDoNothing().returning();
      if (inserted.length > 0) s.countersAt = 0;
    } catch {
      s.known.delete(hash);
    }
  }
  return true;
}

export async function recordPairing(result: "success" | "failure"): Promise<void> {
  const key = result === "success" ? "pair_success" : "pair_failed";
  try {
    const [{ db }, { sql }] = await Promise.all([import("@/db"), import("drizzle-orm")]);
    await db.execute(
      sql`insert into stat_counters (key, value) values (${key}, 1)
          on conflict (key) do update set value = stat_counters.value + 1`,
    );
    state().countersAt = 0;
  } catch (err) {
    console.error("[web-pairing] could not persist pairing counter:", err instanceof Error ? err.message : "error");
  }
  notifyChange();
}

async function loadCounters(): Promise<void> {
  const s = state();
  try {
    const [{ db }, schema, { count }] = await Promise.all([
      import("@/db"),
      import("@/db/schema"),
      import("drizzle-orm"),
    ]);
    const [rows, totals] = await Promise.all([
      db.select().from(schema.statCounters),
      db.select({ c: count() }).from(schema.visitors),
    ]);
    const get = (key: string) => rows.find((r) => r.key === key)?.value ?? 0;
    s.counters = {
      totalVisitors: Number(totals[0]?.c ?? 0),
      successful: get("pair_success"),
      failed: get("pair_failed"),
    };
  } catch {
    s.counters = null;
  }
  s.countersAt = Date.now();
}

/** Returns persisted counters, or null when storage is unavailable. */
export async function getCounters(): Promise<Counters | null> {
  const s = state();
  if (Date.now() - s.countersAt > COUNTER_TTL_MS) {
    s.refreshing ??= loadCounters().finally(() => {
      s.refreshing = null;
    });
    await s.refreshing;
  }
  return s.counters;
}
