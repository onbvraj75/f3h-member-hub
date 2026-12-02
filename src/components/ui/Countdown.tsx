"use client";
import { useEffect, useState } from "react";
import { countdownParts } from "@/lib/time";

export function Countdown({ to, compact = false }: { to: string; compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!now) return <span className="tabular-nums">--</span>;
  const p = countdownParts(new Date(to), now);
  if (compact) {
    const parts = p.days ? `${p.days}d ${p.hours}h` : p.hours ? `${p.hours}h ${p.minutes}m` : `${p.minutes}m ${p.seconds}s`;
    return <span className="tabular-nums">{parts}</span>;
  }
  const cells: [number, string][] = [
    [p.days, "Days"], [p.hours, "Hours"], [p.minutes, "Min"], [p.seconds, "Sec"],
  ];
  return (
    <div className="flex gap-2">
      {cells.map(([v, l]) => (
        <div key={l} className="min-w-[64px] rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur">
          <div className="text-2xl font-bold tabular-nums text-white">{String(v).padStart(2, "0")}</div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">{l}</div>
        </div>
      ))}
    </div>
  );
}
