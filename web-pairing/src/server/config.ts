import path from "node:path";

function int(name: string, fallback: number, min: number, max: number): number {
  const raw = Number.parseInt(process.env[name] ?? "", 10);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, raw));
}

function list(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((v) => v.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

/** Central, env-driven configuration for the Web Pairing service. */
export const config = {
  /** Where linked WhatsApp credentials are stored (never inside /public). */
  sessionDir: path.resolve(
    /* turbopackIgnore: true */ process.env.SESSION_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "sessions", "web-pairing"),
  ),
  restoreSessions: process.env.RESTORE_SESSIONS !== "false",
  maxActivePairings: int("MAX_ACTIVE_PAIRINGS", 5, 1, 50),
  maxLiveSessions: int("MAX_LIVE_SESSIONS", 50, 1, 500),
  maxActivePerIp: int("MAX_ACTIVE_PER_IP", 2, 1, 10),
  startTimeoutMs: 30_000,
  codeTtlMs: int("PAIR_CODE_TTL_SECONDS", 120, 30, 300) * 1000,
  linkTimeoutMs: 60_000,
  phoneCooldownMs: int("PAIR_COOLDOWN_SECONDS", 60, 10, 3600) * 1000,
  ipPairLimit: int("PAIR_IP_LIMIT", 5, 1, 100),
  ipPairWindowMs: 10 * 60_000,
  presenceTimeoutMs: int("PRESENCE_TIMEOUT_SECONDS", 60, 20, 600) * 1000,
  allowedOrigins: list("ALLOWED_ORIGINS"),
  logLevel: process.env.BAILEYS_LOG_LEVEL || "silent",
} as const;
