"use client";

import { useState } from "react";
import { useStats } from "./StatsProvider";

const LINKS = [
  { href: "#pair", label: "Pair" },
  { href: "#dashboard", label: "Dashboard" },
  { href: "#features", label: "Features" },
];

export function StatusPill() {
  const { link } = useStats();
  const cfg = {
    live: { color: "bg-emerald-400", text: "Service online" },
    connecting: { color: "bg-amber-400", text: "Connecting…" },
    offline: { color: "bg-rose-500", text: "Server offline" },
  }[link];
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200" role="status">
      <span className="relative flex h-2 w-2">
        {link === "live" && <span className={`absolute inline-flex h-full w-full animate-pulse-ring rounded-full ${cfg.color}`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${cfg.color}`} />
      </span>
      {cfg.text}
    </span>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <nav className="glass mx-auto mt-3 flex max-w-6xl items-center justify-between rounded-2xl px-4 py-3 sm:px-6" aria-label="Main">
        <a href="#top" className="flex items-center gap-2 font-bold tracking-wide">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-linear-to-br from-neon to-volt text-sm font-black text-void">A</span>
          <span>
            ANIME<span className="text-neon-soft">-MD</span>
          </span>
          <span className="hidden rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 sm:inline">
            Only FiXa
          </span>
        </a>
        <div className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-aqua">
              {l.label}
            </a>
          ))}
          <StatusPill />
        </div>
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 md:hidden"
          aria-expanded={open}
          aria-label="Toggle navigation"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="flex w-5 flex-col gap-1.5">
            <span className={`h-0.5 bg-white transition-transform ${open ? "translate-y-2 rotate-45" : ""}`} />
            <span className={`h-0.5 bg-white transition-opacity ${open ? "opacity-0" : ""}`} />
            <span className={`h-0.5 bg-white transition-transform ${open ? "-translate-y-2 -rotate-45" : ""}`} />
          </span>
        </button>
      </nav>
      {open && (
        <div className="glass mx-3 mt-2 flex flex-col gap-1 rounded-2xl p-3 md:hidden">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-slate-200 hover:bg-white/5">
              {l.label}
            </a>
          ))}
          <div className="px-3 py-2">
            <StatusPill />
          </div>
        </div>
      )}
    </header>
  );
}
