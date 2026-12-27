"use client";
import clsx from "clsx";
import { HOW, LIFE_AREAS, PLAN_YEAR, REVIEW_YEAR } from "@/lib/planner/config";
import { pct, shortInr, type Results } from "@/lib/planner/calc";

export function Panel({ title, children, warn }: { title?: string; children?: React.ReactNode; warn?: boolean }) {
  return (
    <div className={clsx("rounded-2xl border p-5 text-sm", warn ? "border-amber-200 bg-amber-50 text-amber-900" : "border-gold-300/60 bg-gold-50 text-slate-700")}>
      {title && <div className={clsx("text-lg font-bold", warn ? "text-amber-900" : "text-navy-900")}>{title}</div>}
      <div className={clsx("space-y-1", title && "mt-1")}>{children}</div>
    </div>
  );
}
const Small = ({ children }: { children: React.ReactNode }) => <p className="text-xs text-slate-500">{children}</p>;

/** What we worked out from a section's answers, shown right under it. */
export function SectionResult({ id, r }: { id: string; r: Results }) {
  switch (id) {
    case "year":
      if (r.how !== HOW.calc || r.past === null) return null;
      return (
        <Panel title={`${pct(r.past)} in ${REVIEW_YEAR}`}>
          <p>Your portfolio changed by {shortInr(r.gain + r.added)}. You {r.added < 0 ? "took out" : "added"} {shortInr(Math.abs(r.added))}, and {shortInr(r.gain)} came from returns.</p>
          <Small>An estimate. It assumes you added the money evenly through the year.</Small>
        </Panel>
      );
    case "else":
      if (r.split.length < 2) return null;
      return <Panel title={`${shortInr(r.total)} in total`}><p>{r.split.map((x) => `${x.label} ${Math.round(x.share * 100)}%`).join(", ")}</p></Panel>;
    case "systems":
      if (!r.lowest.length || r.lowScore === 5) return null;
      return (
        <Panel title={r.lowest.join(" and ")}>
          <p>{r.lowest.length > 1 ? "Your lowest scores" : "Your lowest score"}, at {r.lowScore} out of 5. {r.lowest.length > 1 ? "One of these" : "This"} could be the system you master in {PLAN_YEAR}.</p>
        </Panel>
      );
    case "mind_calm":
      if (!r.strongest || !r.watch) return null;
      return (
        <Panel title={r.strongest.score === r.watch.score ? "Evenly balanced" : `Strongest: ${r.strongest.trait}. Watch: ${r.watch.trait}.`}>
          <p>Your guardrail for {PLAN_YEAR}: {r.watch.guardrail}</p>
          <Small>This is for your own reflection. It is not a test.</Small>
        </Panel>
      );
    case "spends": {
      if (!r.moneyReady) return null;
      const parts = [[r.expenses, "expenses"], [r.spends, "big spends"], [r.equity, "into equity"], [r.otherIn, "into other areas"], [r.charity, "to charity"]] as const;
      return (
        <Panel warn={r.left < 0} title={r.left < 0 ? `${shortInr(-r.left)} short` : r.left < 1 ? "Every rupee has a job" : `${shortInr(r.left)} left over`}>
          <p>In the year: {shortInr(r.income)} income, {parts.filter(([x]) => x > 0).map(([x, l]) => `${shortInr(x)} ${l}`).join(", ") || "nothing planned yet"}.</p>
          <p>{r.left < 0 ? "Your income doesn't cover this plan yet. Cut a spend or lower the monthly investment." : r.left < 1 ? "Your plan matches your income exactly." : "Decide where this goes before the year starts."}</p>
        </Panel>
      );
    }
    case "number":
      if (r.goal <= 0 || r.months <= 0 || (r.now <= 0 && r.invest <= 0)) return null;
      return (
        <Panel warn={r.needed === null} title={r.needed === null ? "This goal is out of reach in that time" : r.needed === 0 ? "You get there on savings alone" : `You need ${pct(r.needed)} a year`}>
          <p>That is {shortInr(r.now)} today plus {shortInr(r.invest)} a month, for {r.months / 12} year{r.months === 12 ? "" : "s"}.</p>
          <div className="my-2 h-2 overflow-hidden rounded-full bg-white" role="img" aria-label={`${Math.round((r.built ?? 0) * 100)}% of the goal built`}>
            <div className="h-full rounded-full bg-gold-500" style={{ width: `${Math.min(100, (r.built ?? 0) * 100)}%` }} />
          </div>
          <Small>You have already built {Math.round((r.built ?? 0) * 100)}% of your goal.</Small>
        </Panel>
      );
    case "return":
      if (r.planned === null) return null;
      return (
        <div className="space-y-4">
          {r.gap !== null && r.reach !== null && (
            <Panel warn={r.gap > 0.5} title={r.gap > 0.5 ? `Your plan is ${shortInr(r.gap)} short` : "Your plan reaches the goal"}>
              <p>At {pct(r.planned)} a year you would have {shortInr(r.reach)} by the end of {r.goalYear}.</p>
              {r.gap > 0.5 && <p>To close the gap, invest {shortInr(r.extra)} more a month{r.until ? `, or move the goal to ${r.until}` : ""}.</p>}
            </Panel>
          )}
          {r.scenarios.length > 0 && (
            <div>
              <h3 className="font-semibold text-navy-900">Where could you be in December {PLAN_YEAR}?</h3>
              <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {r.scenarios.map((s) => (
                  <div key={s.label} className="card p-4">
                    <div className="text-xs text-slate-500">{s.label}</div>
                    <div className="mt-1 text-lg font-bold text-navy-900">{shortInr(s.value)}</div>
                    <div className="text-xs text-slate-500">{pct(s.rate)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {r.doubles !== null && <Panel warn><p>{pct(r.planned)} a year doubles money about every {r.doubles.toFixed(1)} years. Very few investors keep that up for long. Plan on a lower number and treat anything more as a bonus.</p></Panel>}
        </div>
      );
    case "areas": {
      const n = r.areas.filter((a) => a.text).length;
      if (!n && !r.top) return null;
      return (
        <Panel title={r.top ? `Top area: ${r.top.label}` : "Star the one that matters most"}>
          <p>You have filled in {n} of {LIFE_AREAS.length} areas.{n > 5 ? " That is a lot for one year. Keep only the ones you will really do." : ""}</p>
        </Panel>
      );
    }
    case "rhythm":
      return (
        <Panel title={`${Math.round(r.hours)} hours in the year`}>
          <p>That is about {Math.round((r.hours * 60) / 52)} minutes a week, not counting F3H meetings or your own tasks.</p>
        </Panel>
      );
    default:
      return null;
  }
}
