"use client";

import type { ReactNode } from "react";
import { AnimatedNumber } from "./AnimatedNumber";
import { useStats } from "./StatsProvider";

const TILES = [
  { key: "activeUsers", icon: "👥", label: "Active users", hint: "on the website now", ring: "text-aqua" },
  { key: "totalVisitors", icon: "🌐", label: "Total visitors", hint: "unique browsers", ring: "text-volt" },
  { key: "activePairings", icon: "⏳", label: "Pairing now", hint: "requests in progress", ring: "text-neon-soft" },
  { key: "connectedSessions", icon: "🔗", label: "WhatsApp sessions", hint: "connected right now", ring: "text-emerald-300" },
  { key: "successfulPairings", icon: "✅", label: "Successful pairings", hint: "done and confirmed", ring: "text-emerald-300" },
  { key: "failedPairings", icon: "⚠️", label: "Failed pairings", hint: "closed without a link", ring: "text-rose-300" },
] as const;

function Tile({
  icon,
  label,
  value,
  hint,
  ring,
}: {
  icon: string;
  label: string;
  value: number | null;
  hint: string;
  ring: string;
}) {
  return (
    <div className="tile">
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">{label}</div>
        <span className={`text-base ${ring}`} aria-hidden>
          {icon}
        </span>
      </div>
      <div className="mt-3 text-3xl font-black text-white">
        {value === null ? <span className="text-slate-500">—</span> : <AnimatedNumber value={value} />}
      </div>
      <div className="mt-1 text-xs text-slate-500">{value === null ? "Unavailable" : hint}</div>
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
  const live = link === "live";
  const ok = stats?.successfulPairings ?? null;
  const bad = stats?.failedPairings ?? null;
  const successRate = ok !== null && bad !== null && ok + bad > 0 ? Math.round((ok / (ok + bad)) * 100) : null;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <span className={`h-2.5 w-2.5 rounded-full ${live ? "bg-emerald-400" : offline ? "bg-rose-500" : "bg-amber-400"}`} />
          {live ? "Live — updates automatically" : offline ? "Server offline — retrying" : "Connecting…"}
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          {stats && !offline && <span>Uptime {formatUptime(stats.uptimeSec)}</span>}
          <span className="rounded-full border border-white/10 px-2.5 py-1 font-semibold tracking-widest text-slate-400">ONLY FIXA</span>
        </div>
      </div>

      {!stats ? (
        <div className="glass rounded-2xl p-8 text-center text-slate-400">
          {offline ? "The backend is unreachable right now. No statistics are available." : "Loading live statistics…"}
        </div>
      ) : (
        <div className={`grid grid-cols-2 gap-3 transition-opacity md:grid-cols-3 ${offline ? "opacity-50" : ""}`}>
          {TILES.map((t) => (
            <Tile key={t.key} icon={t.icon} label={t.label} hint={t.hint} ring={t.ring} value={stats[t.key]} />
          ))}
        </div>
      )}

      {stats && (
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <div className="glass flex flex-1 items-center justify-between rounded-2xl p-4">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-slate-400">Server status</div>
              <div className={`mt-2 text-2xl font-black ${offline ? "text-rose-400" : "text-emerald-300"}`}>
                {offline ? "Offline" : "Online"}
              </div>
              <div className="mt-1 text-xs text-slate-500">Aggregated, anonymous data only</div>
            </div>
            <div
              className={`h-16 w-16 rounded-full border-4 ${offline ? "border-rose-500/40" : "border-emerald-400/40"}`}
              aria-hidden
            />
          </div>
          <div className="glass flex-1 rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-widest text-slate-400">Pairing success rate</div>
            <div className="mt-2 text-2xl font-black text-white">{successRate === null ? "—" : `${successRate}%`}</div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-linear-to-r from-aqua via-volt to-neon"
                style={{ width: successRate === null ? "0%" : `${successRate}%` }}
              />
            </div>
            <div className="mt-2 text-xs text-slate-500">Based on stored pairing history</div>
          </div>
        </div>
      )}

      {stats && !stats.analyticsAvailable && (
        <p className="mt-3 text-xs text-amber-300/80">
          Visitor and pairing history storage is unavailable, so those totals are hidden instead of guessed.
        </p>
      )}
    </div>
  );
}
