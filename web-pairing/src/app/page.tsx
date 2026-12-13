import { Dashboard } from "@/components/Dashboard";
import { Hero } from "@/components/Hero";
import { Navbar } from "@/components/Navbar";
import { PairingCard } from "@/components/PairingCard";
import { Reveal } from "@/components/Reveal";
import { StatsProvider } from "@/components/StatsProvider";
import { listCountries } from "@/server/phone";

const FEATURES = [
  { icon: "🔐", title: "Official pairing code", text: "Uses WhatsApp's own “link with phone number” flow. No QR code and no password." },
  { icon: "🛡️", title: "Credentials stay private", text: "Session files stay on the server, are never sent to your browser and are never publicly accessible." },
  { icon: "⚡", title: "Real-time status", text: "The page shows success only after the backend confirms that WhatsApp is really connected." },
  { icon: "📊", title: "Honest statistics", text: "The dashboard shows live aggregated numbers only. When data is unavailable, it says so." },
];

export default function HomePage() {
  const countries = listCountries();
  return (
    <StatsProvider>
      <div className="bg-scene min-h-screen">
        <Navbar />
        <main>
          <Hero />

          <section id="pair" className="px-4 py-20 sm:px-6">
            <Reveal className="mx-auto mb-10 max-w-2xl text-center">
              <h2 className="text-3xl font-black text-white sm:text-4xl">
                Pair your <span className="text-gradient">WhatsApp</span>
              </h2>
              <p className="mt-3 text-slate-400">Pick your country, enter your number and get a pairing code in seconds.</p>
            </Reveal>
            <Reveal delay={100}>
              <PairingCard countries={countries} />
            </Reveal>
          </section>

          <section id="dashboard" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <Reveal className="mb-8">
              <h2 className="text-3xl font-black text-white">Live dashboard</h2>
              <p className="mt-2 text-slate-400">Real-time, anonymous service statistics.</p>
            </Reveal>
            <Reveal delay={100}>
              <Dashboard />
            </Reveal>
          </section>

          <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <Reveal className="mb-10 text-center">
              <h2 className="text-3xl font-black text-white">
                Why <span className="text-gradient">ANIME-MD</span> Web Pairing
              </h2>
              <p className="mt-2 text-slate-400">Built for speed, safety and a clean look.</p>
            </Reveal>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f, i) => (
                <Reveal key={f.title} delay={i * 80}>
                  <div className="glass h-full rounded-2xl p-5 transition-transform duration-300 hover:-translate-y-1">
                    <div className="text-2xl" aria-hidden>
                      {f.icon}
                    </div>
                    <h3 className="mt-3 font-bold text-white">{f.title}</h3>
                    <p className="mt-2 text-sm text-slate-400">{f.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>
        </main>

        <footer className="border-t border-white/5 px-4 py-10 text-center text-sm text-slate-500">
          <p className="font-semibold tracking-wide text-slate-200">
            ANIME<span className="text-neon-soft">-MD</span>
          </p>
          <p className="mt-3 text-[13px] leading-7 tracking-wide text-slate-300">
            ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
            <br />
            𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖
          </p>
          <p className="mt-3 text-xs">Not affiliated with or endorsed by WhatsApp or Meta.</p>
        </footer>
      </div>
    </StatsProvider>
  );
}
