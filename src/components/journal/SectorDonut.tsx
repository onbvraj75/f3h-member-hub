import type { SectorRow } from "@/lib/journal/engine";

// Eight distinguishable colours, then grey for the rest.
const COLORS = ["#0B1B3F", "#E0A526", "#2A4790", "#10B981", "#F43F5E", "#8B5CF6", "#0EA5E9", "#F97316"];
export const sectorColor = (i: number) => COLORS[i] ?? "#94A3B8";

export function SectorDonut({ sectors }: { sectors: SectorRow[] }) {
  const parts = sectors.filter((s) => s.weight > 0);
  if (parts.length === 0) return <p className="text-sm text-slate-500">No open holdings yet.</p>;
  let at = 0;
  const stops = parts.map((s, i) => {
    const from = at;
    at += s.weight;
    return `${sectorColor(i)} ${from}% ${at}%`;
  });
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div
        className="relative h-40 w-40 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${stops.join(", ")})` }}
        role="img"
        aria-label={parts.map((s) => `${s.sector} ${s.weight.toFixed(1)}%`).join(", ")}
      >
        <div className="absolute inset-6 grid place-items-center rounded-full bg-white text-center">
          <div>
            <div className="text-2xl font-bold text-navy-900">{parts.length}</div>
            <div className="text-[11px] uppercase tracking-wide text-slate-500">sectors</div>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-1.5 text-sm">
        {parts.map((s, i) => (
          <li key={s.sector} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 truncate">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: sectorColor(i) }} />
              <span className="truncate text-slate-700">{s.sector}</span>
            </span>
            <span className="tabular-nums font-semibold text-navy-900">{s.weight.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
