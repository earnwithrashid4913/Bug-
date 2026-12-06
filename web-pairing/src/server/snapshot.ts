import type { StatsSnapshot } from "@/lib/types";
import { getCounts } from "./pairing/manager";
import { activeUsers, getCounters, onChange } from "./stats";

interface Hub {
  subs: Set<(s: StatsSnapshot) => void>;
  timer: NodeJS.Timeout | null;
  unsubscribe: (() => void) | null;
  debounce: NodeJS.Timeout | null;
}

const g = globalThis as typeof globalThis & { __amdHub?: Hub };
const hub = (g.__amdHub ??= { subs: new Set(), timer: null, unsubscribe: null, debounce: null });

export async function buildSnapshot(): Promise<StatsSnapshot> {
  const counters = await getCounters();
  const { activePairings, connectedSessions } = getCounts();
  return {
    serverStatus: "online",
    uptimeSec: Math.floor(process.uptime()),
    activeUsers: activeUsers(),
    activePairings,
    connectedSessions,
    totalVisitors: counters?.totalVisitors ?? null,
    successfulPairings: counters?.successful ?? null,
    failedPairings: counters?.failed ?? null,
    analyticsAvailable: counters !== null,
    ts: Date.now(),
  };
}

async function broadcast(): Promise<void> {
  if (hub.subs.size === 0) return;
  const snapshot = await buildSnapshot();
  for (const send of hub.subs) send(snapshot);
}

/** Subscribes to live snapshots. A single shared timer serves every connected browser. */
export function subscribe(send: (s: StatsSnapshot) => void): () => void {
  hub.subs.add(send);
  if (!hub.timer) {
    hub.timer = setInterval(() => void broadcast().catch(() => undefined), 3000);
    hub.unsubscribe = onChange(() => {
      if (hub.debounce) return;
      hub.debounce = setTimeout(() => {
        hub.debounce = null;
        void broadcast().catch(() => undefined);
      }, 400);
    });
  }
  buildSnapshot().then(send).catch(() => undefined);
  return () => {
    hub.subs.delete(send);
    if (hub.subs.size === 0) {
      if (hub.timer) clearInterval(hub.timer);
      if (hub.debounce) clearTimeout(hub.debounce);
      hub.unsubscribe?.();
      hub.timer = null;
      hub.debounce = null;
      hub.unsubscribe = null;
    }
  };
}
