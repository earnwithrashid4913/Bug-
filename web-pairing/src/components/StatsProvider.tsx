"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { API_BASE, api } from "@/lib/api";
import type { StatsSnapshot } from "@/lib/types";

export type LinkState = "connecting" | "live" | "offline";

interface StatsContextValue {
  stats: StatsSnapshot | null;
  link: LinkState;
}

const StatsContext = createContext<StatsContextValue>({ stats: null, link: "connecting" });

export const useStats = () => useContext(StatsContext);

function browserId(): string {
  try {
    let id = localStorage.getItem("amd_vid");
    if (!id || !/^[a-f0-9]{32}$/.test(id)) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("amd_vid", id);
    }
    return id;
  } catch {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  }
}

const STALE_MS = 9_000;

/** Live statistics via Server-Sent Events (with polling fallback) + visitor heartbeat. */
export function StatsProvider({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState<StatsSnapshot | null>(null);
  const [link, setLink] = useState<LinkState>("connecting");

  useEffect(() => {
    let last = 0;
    let disposed = false;
    const accept = (s: StatsSnapshot) => {
      last = Date.now();
      setStats(s);
      setLink("live");
    };

    let source: EventSource | null = null;
    try {
      source = new EventSource(`${API_BASE}/api/stats/stream`);
      source.addEventListener("stats", (e) => {
        try {
          accept(JSON.parse((e as MessageEvent<string>).data) as StatsSnapshot);
        } catch {
          /* ignore malformed frame */
        }
      });
    } catch {
      source = null;
    }

    const watchdog = setInterval(async () => {
      if (disposed || Date.now() - last < STALE_MS) return;
      try {
        const res = await api<{ stats: StatsSnapshot }>("/api/stats");
        if (!disposed) accept(res.stats);
      } catch {
        if (!disposed) setLink("offline");
      }
    }, 4_000);

    // Initial fetch so numbers appear immediately even if SSE is slow.
    api<{ stats: StatsSnapshot }>("/api/stats").then((r) => !disposed && last === 0 && accept(r.stats)).catch(() => undefined);

    const id = browserId();
    const beat = () => {
      if (document.visibilityState !== "visible") return;
      api("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      }).catch(() => undefined);
    };
    beat();
    const heartbeat = setInterval(beat, 20_000);
    document.addEventListener("visibilitychange", beat);

    return () => {
      disposed = true;
      source?.close();
      clearInterval(watchdog);
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", beat);
    };
  }, []);

  const value = useMemo(() => ({ stats, link }), [stats, link]);
  return <StatsContext.Provider value={value}>{children}</StatsContext.Provider>;
}
