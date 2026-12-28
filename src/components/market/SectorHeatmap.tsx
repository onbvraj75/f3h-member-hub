import clsx from "clsx";
import type { SectorPerf } from "@/lib/market/data";

// Diverging green–red scale with a neutral grey middle, in steps like an exchange heat map.
// Every tile also prints its number, so the colour is never the only cue.
export const HEAT_STEPS: { min: number; label: string; tile: string; ink: string }[] = [
  { min: 3, label: "3% +", tile: "bg-emerald-700", ink: "text-white" },
  { min: 2, label: "2 to 3%", tile: "bg-emerald-600", ink: "text-white" },
  { min: 1, label: "1 to 2%", tile: "bg-emerald-400", ink: "text-emerald-950" },
  { min: 0.25, label: "0.25 to 1%", tile: "bg-emerald-200", ink: "text-emerald-950" },
  { min: -0.25, label: "± 0.25%", tile: "bg-slate-200", ink: "text-slate-800" },
  { min: -1, label: "-0.25 to -1%", tile: "bg-rose-200", ink: "text-rose-950" },
  { min: -2, label: "-1 to -2%", tile: "bg-rose-500", ink: "text-white" },
  { min: -3, label: "-2 to -3%", tile: "bg-rose-600", ink: "text-white" },
  { min: -Infinity, label: "-3% or less", tile: "bg-rose-700", ink: "text-white" },
];

export const heatStep = (pct: number) => HEAT_STEPS.find((s) => pct >= s.min)!;

export function SectorHeatmap({ sectors, weekLabel }: { sectors: SectorPerf[]; weekLabel: string }) {
  if (sectors.length === 0) return null;
  const sorted = [...sectors].sort((a, b) => b.weekChange - a.weekChange);
  return (
    <section className="card mt-8 p-5">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-semibold text-navy-900">All {sorted.length} Nifty sectors: weekly heat map</h2>
          <p className="text-xs text-slate-500">Weekly gain % for {weekLabel}, best to worst. Same figures as the ranking above.</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
        {sorted.map((s, i) => {
          const step = heatStep(s.weekChange);
          return (
            <li
              key={s.id}
              title={`${s.name}: ${s.weekChange >= 0 ? "+" : ""}${s.weekChange.toFixed(2)}% for the week · average of ${s.stocks} stocks · rank ${i + 1} of ${sorted.length}`}
              className={clsx("flex min-h-[88px] flex-col justify-between rounded-lg p-3 transition hover:ring-2 hover:ring-navy-900/40", step.tile, step.ink)}
            >
              <span className="text-xs font-semibold leading-tight opacity-90">{s.name.replace(/^Nifty /, "")}</span>
              <span className="text-xl font-bold tabular-nums">
                {s.weekChange >= 0 ? "+" : ""}
                {s.weekChange.toFixed(2)}%
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500" aria-label="Colour legend">
        {HEAT_STEPS.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1">
            <span className={clsx("h-3 w-3 rounded-sm", s.tile)} />
            {s.label}
          </span>
        ))}
      </div>
    </section>
  );
}
