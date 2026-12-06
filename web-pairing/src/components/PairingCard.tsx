"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiFailure, api } from "@/lib/api";
import type { CountryOption, PairAttempt } from "@/lib/types";

const TERMINAL = ["connected", "failed", "expired", "cancelled", "disconnected"];

const STEPS = ["Request code", "Enter in WhatsApp", "Linked"];

function stepIndex(status: PairAttempt["status"]): number {
  if (status === "starting") return 0;
  if (status === "code_ready") return 1;
  if (status === "linking") return 1;
  return 2;
}

function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Stepper({ status }: { status: PairAttempt["status"] }) {
  const current = stepIndex(status);
  return (
    <ol className="mb-6 flex items-center gap-2 text-xs" aria-label="Pairing progress">
      {STEPS.map((label, i) => (
        <li key={label} className="flex flex-1 items-center gap-2">
          <span
            className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-bold transition-colors ${
              i < current || status === "connected"
                ? "border-aqua bg-aqua text-void"
                : i === current
                  ? "border-neon bg-neon/20 text-white"
                  : "border-white/15 text-slate-500"
            }`}
          >
            {i + 1}
          </span>
          <span className={`hidden sm:inline ${i <= current ? "text-slate-200" : "text-slate-500"}`}>{label}</span>
          {i < STEPS.length - 1 && <span className="h-px flex-1 bg-white/10" />}
        </li>
      ))}
    </ol>
  );
}

export function PairingCard({ countries }: { countries: CountryOption[] }) {
  const [country, setCountry] = useState("US");
  const [number, setNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<PairAttempt | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const pollFails = useRef(0);

  useEffect(() => {
    const region = navigator.language.split("-")[1]?.toUpperCase();
    if (region && countries.some((c) => c.iso === region)) setCountry(region);
  }, [countries]);

  const id = attempt?.id;
  const active = attempt !== null && !TERMINAL.includes(attempt.status);

  // Poll the real backend status until it reaches a terminal state.
  useEffect(() => {
    if (!id || !active) return;
    let stopped = false;
    pollFails.current = 0;
    const tick = async () => {
      try {
        const res = await api<{ attempt: PairAttempt }>(`/api/pair/${id}`);
        if (stopped) return;
        pollFails.current = 0;
        setPollError(null);
        setAttempt(res.attempt);
      } catch (err) {
        if (stopped) return;
        if (err instanceof ApiFailure && err.code === "NOT_FOUND") {
          setAttempt((a) => (a ? { ...a, status: "expired", code: null, error: { code: "GONE", message: err.message } } : a));
          return;
        }
        pollFails.current += 1;
        setPollError("Connection problem — retrying…");
      }
    };
    const timer = setInterval(tick, 1500);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [id, active]);

  // Countdown ticker (only while a code is displayed).
  useEffect(() => {
    if (attempt?.status !== "code_ready") return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [attempt?.status]);

  const onSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (submitting) return;
      const digits = number.replace(/\D/g, "");
      if (digits.length < 6 || digits.length > 15) {
        setFormError("Enter your phone number without the country code (6–15 digits).");
        return;
      }
      setFormError(null);
      setSubmitting(true);
      try {
        const res = await api<{ attempt: PairAttempt }>("/api/pair", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ country, number: digits }),
        });
        setAttempt(res.attempt);
        setPollError(null);
      } catch (err) {
        const msg = err instanceof ApiFailure ? err.message : "Something went wrong. Please try again.";
        setFormError(msg);
      } finally {
        setSubmitting(false);
      }
    },
    [country, number, submitting],
  );

  const reset = useCallback(() => {
    setAttempt(null);
    setFormError(null);
    setPollError(null);
    setCopied(false);
  }, []);

  const cancel = useCallback(async () => {
    if (!attempt) return;
    try {
      await api(`/api/pair/${attempt.id}`, { method: "DELETE" });
    } catch {
      /* the attempt will expire on its own */
    }
    reset();
  }, [attempt, reset]);

  const copy = useCallback(async () => {
    if (!attempt?.code) return;
    try {
      await navigator.clipboard.writeText(attempt.code.replace("-", ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable */
    }
  }, [attempt?.code]);

  const remaining = attempt?.expiresAt ? Math.max(0, Math.ceil((attempt.expiresAt - now) / 1000)) : null;

  return (
    <div className="glass glow-border mx-auto w-full max-w-xl rounded-3xl p-5 sm:p-8" aria-live="polite">
      {attempt && <Stepper status={attempt.status} />}

      {!attempt && (
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <div>
            <label htmlFor="country" className="mb-2 block text-sm font-medium text-slate-300">
              Country
            </label>
            <select id="country" className="field" value={country} onChange={(e) => setCountry(e.target.value)}>
              {countries.map((c) => (
                <option key={c.iso} value={c.iso}>
                  {c.flag} {c.name} (+{c.dial})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="number" className="mb-2 block text-sm font-medium text-slate-300">
              WhatsApp number
            </label>
            <div className="flex items-stretch gap-2">
              <span className="field flex w-auto shrink-0 items-center text-slate-300">
                +{countries.find((c) => c.iso === country)?.dial}
              </span>
              <input
                id="number"
                className="field"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="Phone number"
                maxLength={20}
                value={number}
                onChange={(e) => setNumber(e.target.value.replace(/[^\d\s-]/g, ""))}
                aria-invalid={formError ? true : undefined}
                aria-describedby={formError ? "pair-error" : undefined}
                disabled={submitting}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">Your number is used only to request the code and is never shown publicly.</p>
          </div>
          {formError && (
            <p id="pair-error" role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {formError}
            </p>
          )}
          <button type="submit" disabled={submitting} className="btn-neon flex w-full items-center justify-center gap-3 rounded-xl px-6 py-4 font-semibold text-white">
            {submitting ? (
              <>
                <Spinner /> Contacting WhatsApp…
              </>
            ) : (
              "Generate Pairing Code"
            )}
          </button>
        </form>
      )}

      {attempt?.status === "starting" && (
        <div className="py-8 text-center">
          <Spinner className="mx-auto h-10 w-10 text-aqua" />
          <p className="mt-4 font-medium text-white">Requesting a code for {attempt.maskedPhone}…</p>
          <p className="mt-1 text-sm text-slate-400">Connecting to WhatsApp securely.</p>
          <button type="button" onClick={cancel} className="mt-6 text-sm text-slate-400 underline hover:text-white">
            Cancel
          </button>
        </div>
      )}

      {attempt?.status === "code_ready" && attempt.code && (
        <div className="text-center">
          <p className="text-sm text-slate-400">Pairing code for {attempt.maskedPhone}</p>
          <div className="pop-in my-4 rounded-2xl border border-aqua/40 bg-aqua/5 px-4 py-6">
            <div className="select-all font-mono text-3xl font-black tracking-[0.18em] text-white sm:text-5xl" data-testid="pair-code">
              {attempt.code}
            </div>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button type="button" onClick={copy} className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:border-aqua/60">
              {copied ? "Copied ✓" : "Copy code"}
            </button>
            {remaining !== null && (
              <span className={`text-sm ${remaining <= 20 ? "text-amber-300" : "text-slate-400"}`}>Expires in {remaining}s</span>
            )}
          </div>
          <ol className="mx-auto mt-6 max-w-sm space-y-2 text-left text-sm text-slate-300">
            <li>1. Open WhatsApp on your phone.</li>
            <li>2. Go to <strong>Settings → Linked devices → Link a device</strong>.</li>
            <li>3. Tap <strong>Link with phone number instead</strong> and enter the code above.</li>
          </ol>
          <p className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Spinner className="h-3.5 w-3.5" /> Waiting for WhatsApp to confirm…
          </p>
          <button type="button" onClick={cancel} className="mt-4 text-sm text-slate-400 underline hover:text-white">
            Cancel
          </button>
        </div>
      )}

      {attempt?.status === "linking" && (
        <div className="py-8 text-center">
          <Spinner className="mx-auto h-10 w-10 text-neon-soft" />
          <p className="mt-4 font-medium text-white">Code accepted — finishing the link…</p>
          <p className="mt-1 text-sm text-slate-400">Keep WhatsApp open for a few more seconds.</p>
        </div>
      )}

      {attempt && (attempt.status === "connected" || attempt.status === "reconnecting") && (
        <div className="py-6 text-center">
          <div className="relative mx-auto grid h-20 w-20 place-items-center">
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-emerald-400/40" />
            <svg viewBox="0 0 52 52" className="pop-in relative h-20 w-20" aria-hidden>
              <circle cx="26" cy="26" r="24" fill="rgba(16,185,129,0.15)" stroke="#34d399" strokeWidth="2" />
              <path className="check-path" d="M15 27l8 8 14-16" fill="none" stroke="#34d399" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h3 className="mt-5 text-2xl font-bold text-white">WhatsApp linked!</h3>
          <p className="mt-2 text-slate-300">{attempt.maskedPhone} is now connected to ANIME-MD.</p>
          <button type="button" onClick={reset} className="mt-6 rounded-xl border border-white/15 px-5 py-2.5 text-sm hover:border-aqua/60">
            Pair another number
          </button>
        </div>
      )}

      {attempt && ["failed", "expired", "cancelled", "disconnected"].includes(attempt.status) && (
        <div className="py-6 text-center">
          <div className="pop-in mx-auto grid h-16 w-16 place-items-center rounded-full border border-rose-400/50 bg-rose-500/10 text-3xl text-rose-300" aria-hidden>
            !
          </div>
          <h3 className="mt-4 text-xl font-bold text-white">{attempt.status === "expired" ? "Code expired" : "Pairing didn’t complete"}</h3>
          <p role="alert" className="mt-2 text-slate-300">
            {attempt.error?.message ?? "The pairing request ended before WhatsApp confirmed the link."}
          </p>
          <button type="button" onClick={reset} className="btn-neon mt-6 rounded-xl px-7 py-3 font-semibold text-white">
            Try again
          </button>
        </div>
      )}

      {pollError && active && <p className="mt-4 text-center text-xs text-amber-300">{pollError}</p>}
    </div>
  );
}
