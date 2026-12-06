import { ApiError } from "./http";

interface Entry {
  hits: number[];
  windowMs: number;
}

interface RateState {
  entries: Map<string, Entry>;
  sweeper: NodeJS.Timeout | null;
}

const g = globalThis as typeof globalThis & { __amdRate?: RateState };

function state(): RateState {
  if (!g.__amdRate) g.__amdRate = { entries: new Map(), sweeper: null };
  const s = g.__amdRate;
  if (!s.sweeper) {
    s.sweeper = setInterval(() => {
      const now = Date.now();
      for (const [key, entry] of s.entries) {
        const last = entry.hits[entry.hits.length - 1] ?? 0;
        if (now - last > entry.windowMs) s.entries.delete(key);
      }
    }, 60_000);
    s.sweeper.unref();
  }
  return s;
}

/** In-memory sliding-window limiter. Throws a 429 ApiError when the limit is exceeded. */
export function rateLimit(name: string, key: string, limit: number, windowMs: number): void {
  const { entries } = state();
  const id = `${name}:${key}`;
  const now = Date.now();
  const entry = entries.get(id) ?? { hits: [], windowMs };
  entry.hits = entry.hits.filter((t) => now - t < windowMs);
  if (entry.hits.length >= limit) {
    const retry = Math.max(1, Math.ceil((windowMs - (now - entry.hits[0])) / 1000));
    entries.set(id, entry);
    throw new ApiError(429, "RATE_LIMITED", "Too many requests. Please slow down.", retry);
  }
  entry.hits.push(now);
  entries.set(id, entry);
}
