"use client";

import type { ReactNode } from "react";
import { AnimatedNumber } from "./AnimatedNumber";
import { useStats } from "./StatsProvider";

function Tile({ label, value, hint, accent }: { label: string; value: number | null; hint?: string; accent: string }) {
  return (
    <div className="glass relative overflow-hidden rounded-2xl p-4">
      <span className={`absolute inset-x-0 top-0 h-0.5 bg-linear-to-r ${accent}`} aria-hidden />
      <div className="text-[11px] uppercase tracking-widest text-slate-400">{label}</div>
      <div className="mt-2 text-3xl font-black text-white">{value === null ? <span className="text-slate-500">—</span> : <AnimatedNumber value={value} />}</div>
      <div className="mt-1 text-xs text-slate-500">{value === null ? "Unavailable" : (hint ?? " ")}</div>
    </div>
  );
}

function formatUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function Dashboard(): ReactNode {
  const { stats, link } = useStats();
  const offline = link === "offline";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <span className={`h-2 w-2 rounded-full ${link === "live" ? "bg-emerald-400" : link === "offline" ? "bg-rose-500" : "bg-amber-400"}`} />
          {link === "live" ? "Live — updates automatically" : link === "offline" ? "Server offline — retrying" : "Connecting…"}
        </div>
        {stats && !offline && <div className="text-xs text-slate-500">Uptime {formatUptime(stats.uptimeSec)}</div>}
      </div>

      {!stats ? (
        <div className="glass rounded-2xl p-8 text-center text-slate-400">
          {offline ? "The backend is unreachable right now. No statistics are available." : "Loading live statistics…"}
        </div>
      ) : (
        <div className={`grid grid-cols-2 gap-3 transition-opacity md:grid-cols-4 ${offline ? "opacity-50" : ""}`}>
          <Tile label="Active users" value={stats.activeUsers} hint="on the website now" accent="from-neon to-aqua" />
          <Tile label="Total visitors" value={stats.totalVisitors} hint="unique browsers" accent="from-volt to-aqua" />
          <Tile label="Pairing now" value={stats.activePairings} hint="requests in progress" accent="from-neon to-sakura" />
          <Tile label="WhatsApp sessions" value={stats.connectedSessions} hint="connected right now" accent="from-emerald-400 to-aqua" />
          <Tile label="Successful pairings" value={stats.successfulPairings} accent="from-emerald-400 to-volt" />
          <Tile label="Failed pairings" value={stats.failedPairings} accent="from-rose-500 to-neon" />
          <div className="glass col-span-2 flex items-center justify-between rounded-2xl p-4">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-slate-400">Server status</div>
              <div className={`mt-2 text-2xl font-black ${offline ? "text-rose-400" : "text-emerald-300"}`}>{offline ? "Offline" : "Online"}</div>
              <div className="mt-1 text-xs text-slate-500">Aggregated, anonymous data only</div>
            </div>
            <div className="hidden text-right text-xs text-slate-500 sm:block">
              Visitors and WhatsApp sessions
              <br />
              are tracked separately.
            </div>
          </div>
        </div>
      )}
      {stats && !stats.analyticsAvailable && (
        <p className="mt-3 text-xs text-amber-300/80">Visitor and pairing history storage is unavailable, so those totals are hidden instead of guessed.</p>
      )}
    </div>
  );
}
