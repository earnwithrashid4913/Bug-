"use client";

import Image from "next/image";
import { AnimatedNumber } from "./AnimatedNumber";
import { useStats } from "./StatsProvider";

const PETALS = Array.from({ length: 12 }, (_, i) => ({
  left: `${(i * 8.3 + 4) % 100}%`,
  delay: `${(i * 1.7) % 12}s`,
  duration: `${12 + (i % 5) * 2}s`,
}));

function MiniStat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="glass rounded-2xl px-4 py-3 text-center">
      <div className="text-2xl font-bold text-white">{value === null ? "—" : <AnimatedNumber value={value} />}</div>
      <div className="text-[11px] uppercase tracking-widest text-slate-400">{label}</div>
    </div>
  );
}

export function Hero() {
  const { stats } = useStats();
  return (
    <section id="top" className="relative isolate overflow-hidden px-4 pb-20 pt-32 sm:px-6 sm:pt-40">
      <div className="grid-lines absolute inset-0 -z-10" aria-hidden />
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        {PETALS.map((p, i) => (
          <span key={i} className="petal" style={{ left: p.left, animationDelay: p.delay, animationDuration: p.duration }} />
        ))}
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
        <div className="animate-rise">
          <span className="mb-5 inline-block rounded-full border border-neon/40 bg-neon/10 px-4 py-1 text-xs uppercase tracking-[0.25em] text-neon-soft">
            Web Pairing
          </span>
          <h1 className="text-4xl font-black leading-tight sm:text-5xl lg:text-6xl">
            <span className="text-gradient">ANIME-MD</span>
            <br />
            <span className="text-white">ULTIMATE</span>
          </h1>
          <p className="mt-4 text-lg font-medium text-aqua">ANIME-MD — Next Generation WhatsApp Automation</p>
          <p className="mt-4 max-w-xl text-slate-300">
            Link your WhatsApp account straight from the browser. Enter your number, get an official pairing code, and
            type it into WhatsApp&apos;s <em>Linked devices</em> screen. No QR scanning required.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a href="#pair" className="btn-neon inline-flex items-center gap-2 rounded-xl px-7 py-3.5 font-semibold text-white">
              Pair Your WhatsApp <span aria-hidden>→</span>
            </a>
            <a href="#dashboard" className="rounded-xl border border-white/15 px-6 py-3.5 text-slate-200 transition hover:border-aqua/60 hover:text-aqua">
              Live dashboard
            </a>
          </div>
          <div className="mt-10 grid max-w-md grid-cols-3 gap-3">
            <MiniStat label="Online now" value={stats?.activeUsers ?? null} />
            <MiniStat label="Linked" value={stats?.connectedSessions ?? null} />
            <MiniStat label="Pairings" value={stats?.successfulPairings ?? null} />
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md animate-rise [animation-delay:150ms]">
          <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-linear-to-br from-neon/40 via-volt/20 to-aqua/30 blur-3xl" aria-hidden />
          <div className="glow-border glass animate-float overflow-hidden rounded-3xl p-2">
            <Image
              src="/images/hero.jpg"
              alt="Anime cyberpunk city at night with neon lights"
              width={900}
              height={900}
              priority
              sizes="(max-width: 1024px) 90vw, 448px"
              className="aspect-square w-full rounded-2xl object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
