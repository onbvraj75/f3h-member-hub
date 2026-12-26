"use client";
import clsx from "clsx";
import { inr, signedInr } from "@/lib/journal/format";
import { PAPERWORK, PLAN_YEAR, REVIEW_YEAR, type TabId } from "@/lib/planner/config";
import { FREEDOM_YEARS, shortInr, type Results } from "@/lib/planner/calc";

export const share = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
export const freedomText = (r: Results) => (r.freedomNumber <= 0 ? "—" : r.freedomYear ? String(r.freedomYear) : `Not within ${FREEDOM_YEARS} years`);

type Line = { label: string; value: string; strong?: boolean; bad?: boolean };

function lines(tab: TabId, r: Results): Line[] {
  switch (tab) {
    case "review":
      return [
        { label: "Money in", value: inr(r.in26) }, { label: "Money out", value: inr(r.out26) },
        { label: "Left over", value: inr(r.left26), strong: true, bad: r.left26 < 0 },
        { label: "Savings rate", value: share(r.saveRate26) }, { label: "Share of income invested", value: share(r.investRate26) },
      ];
    case "networth":
      return [
        { label: "Owned", value: inr(r.owned) }, { label: "Owed", value: inr(r.owed) },
        { label: "Net worth", value: inr(r.netWorth), strong: true, bad: r.netWorth < 0 },
        ...(r.nwChange === null ? [] : [{ label: `Change in ${REVIEW_YEAR}`, value: signedInr(r.nwChange), bad: r.nwChange < 0 }]),
        { label: "Owed at 12% or more", value: inr(r.costly), bad: r.costly > 0 }, { label: "EMIs a month", value: inr(r.emi) },
      ];
    case "budget":
      return [
        { label: "Income", value: inr(r.income) }, { label: "Needs", value: inr(r.needs) }, { label: "Wants", value: inr(r.wants) },
        { label: "Loans", value: inr(r.emi + r.extra) }, { label: "Investing", value: inr(r.investing) },
        { label: r.spare < 0 ? "Short each month" : "Still free", value: inr(Math.abs(r.spare)), strong: true, bad: r.spare < 0 },
        { label: "Share of income invested", value: share(r.investRate) },
      ];
    case "investing":
      return [
        { label: "Invested today", value: inr(r.invested), strong: true },
        ...(r.beat === null ? [] : [{ label: "You vs the Nifty 50", value: `${r.beat > 0 ? "+" : r.beat < 0 ? "−" : ""}${Math.abs(r.beat).toFixed(1)} points`, bad: r.beat < 0 }]),
        { label: "Target mix adds up to", value: share(r.mixTotal), bad: r.mixTotal > 0 && Math.abs(r.mixTotal - 1) > 0.001 },
      ];
    case "goals":
      return [
        { label: "Goals need, a month", value: inr(r.goalsNeed), strong: true }, { label: "You plan to invest", value: inr(r.investing) },
        { label: r.goalsNeed > r.investing ? "Short by" : "Room left", value: inr(Math.abs(r.investing - r.goalsNeed)), bad: r.goalsNeed > r.investing + 0.5 },
      ];
    case "protection":
      return [
        { label: "Emergency fund needed", value: inr(r.emergencyNeed) }, { label: "Emergency fund gap", value: inr(r.emergencyGap), strong: true, bad: r.emergencyGap > 0 },
        { label: "Life cover needed", value: inr(r.lifeNeed) }, { label: "Life cover gap", value: inr(r.lifeGap), strong: true, bad: r.lifeGap > 0 },
        { label: "Health cover gap", value: inr(r.healthGap), bad: r.healthGap > 0 }, { label: "Paperwork done", value: `${r.paperwork} of ${PAPERWORK.length}` },
      ];
    case "freedom":
      return [
        { label: "Expenses used, a year", value: inr(r.freedomSpend) }, { label: "Freedom number", value: shortInr(r.freedomNumber), strong: true },
        { label: "Investments today", value: shortInr(r.invested) }, { label: "Estimated freedom year", value: freedomText(r), strong: true },
      ];
    case "action":
      return [{ label: "Actions done", value: `${r.actionsDone} of ${r.actionsTotal}`, strong: true }];
    default:
      return [];
  }
}

export function Meter({ value, label }: { value: number; label: string }) {
  const w = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-gold-100" role="img" aria-label={`${label}: ${Math.round(value * 100)}%`}>
      <div className="h-full rounded-full bg-gold-500 transition-all duration-500" style={{ width: `${w}%` }} />
    </div>
  );
}

export function Insights({ tab, r }: { tab: TabId; r: Results }) {
  const list = lines(tab, r);
  return (
    <aside className="card p-5 lg:sticky lg:top-24">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Worked out for you</h2>
      <dl className="mt-3 space-y-2.5">
        {list.map((l) => (
          <div key={l.label} className="flex items-baseline justify-between gap-3">
            <dt className="text-sm text-slate-600">{l.label}</dt>
            <dd className={clsx("whitespace-nowrap text-right tabular-nums", l.strong ? "text-lg font-bold" : "text-sm font-semibold", l.bad ? "text-rose-600" : "text-navy-900")}>{l.value}</dd>
          </div>
        ))}
      </dl>
      {tab === "freedom" && r.freedomShare !== null && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-1.5 flex justify-between text-xs text-slate-600"><span>How far you have come</span><span className="font-semibold text-navy-900">{share(r.freedomShare)}</span></div>
          <Meter value={r.freedomShare} label="Progress to the freedom number" />
          <p className="mt-3 text-xs text-slate-500">An estimate that starts with today&apos;s investments and adds your {PLAN_YEAR} monthly investing. Both sides grow at the rates you set.</p>
        </div>
      )}
      {tab === "investing" && r.invested > 0 && (
        <table className="mt-4 w-full border-t border-slate-100 text-xs">
          <thead><tr className="text-slate-500"><th className="pb-1 pt-4 text-left font-medium">Mix</th><th className="pb-1 pt-4 text-right font-medium">Today</th><th className="pb-1 pt-4 text-right font-medium">Target</th><th className="pb-1 pt-4 text-right font-medium">Move</th></tr></thead>
          <tbody>
            {r.mix.map((m) => (
              <tr key={m.key} className="border-t border-slate-50">
                <td className="py-1.5 pr-2 text-slate-700">{m.label}</td>
                <td className="text-right tabular-nums">{share(m.now)}</td>
                <td className="text-right tabular-nums">{r.mixTotal > 0 ? share(m.target) : "—"}</td>
                <td className="whitespace-nowrap pl-2 text-right font-semibold tabular-nums text-navy-900">{Math.abs(r.mixTotal - 1) < 0.001 ? (m.move > 0 ? "+" : "") + shortInr(m.move) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </aside>
  );
}
