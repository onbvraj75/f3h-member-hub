"use client";

import { useEffect, useState } from "react";

const pad = (n: number) => n.toString().padStart(2, "0");

/** Counts down to the real class start. Shows a "live now" line while late joiners can still come in. */
export function Countdown({ startIso, compact = false }: { startIso: string; compact?: boolean }) {
  const start = new Date(startIso).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Render a stable placeholder on the server and first paint to avoid a hydration mismatch.
  const left = now === null ? null : Math.max(0, start - now);
  if (left === 0) {
    return (
      <p className="flex items-center justify-center gap-2 font-semibold text-emerald-300">
        <span className="h-2 w-2 animate-pulseDot rounded-full bg-emerald-400" /> Class is live now · ఇప్పుడే join అవ్వండి
      </p>
    );
  }
  const s = left === null ? 0 : Math.floor(left / 1000);
  const parts = [
    { v: Math.floor(s / 86400), l: "Days" },
    { v: Math.floor((s % 86400) / 3600), l: "Hrs" },
    { v: Math.floor((s % 3600) / 60), l: "Min" },
    { v: s % 60, l: "Sec" },
  ];

  if (compact) {
    return (
      <span className="tabular-nums" suppressHydrationWarning>
        {left === null ? "--:--:--" : `${parts[0].v}d ${pad(parts[1].v)}:${pad(parts[2].v)}:${pad(parts[3].v)}`}
      </span>
    );
  }

  return (
    <div className="flex justify-center gap-2 sm:gap-3" aria-label="Time until the class starts">
      {parts.map((p) => (
        <div key={p.l} className="w-16 rounded-xl border border-white/10 bg-white/5 py-2 text-center sm:w-20">
          <div className="font-display text-2xl font-bold tabular-nums text-white sm:text-3xl" suppressHydrationWarning>
            {left === null ? "--" : pad(p.v)}
          </div>
          <div className="text-[11px] uppercase tracking-wider text-white/50">{p.l}</div>
        </div>
      ))}
    </div>
  );
}
