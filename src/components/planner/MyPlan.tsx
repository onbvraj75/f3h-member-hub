"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Download, FileSpreadsheet, Trash2 } from "lucide-react";
import { FIELDS, PLAN_YEAR, type TabId } from "@/lib/planner/config";
import { calendar, everyWeek, missing, planLines, planText, shortInr, type Plan, type Results, type Value } from "@/lib/planner/calc";
import { FieldInput } from "./FieldInput";
import { Panel } from "./Results";

type Props = {
  plan: Plan; r: Results; name: string; go: (tab: TabId) => void; setField: (key: string, v: Value) => void;
  download: (blank: boolean) => void; downloading: boolean; erase: () => Promise<boolean>;
};

export function MyPlan({ plan, r, name, go, setField, download, downloading, erase }: Props) {
  const [asking, setAsking] = useState(false);
  const gaps = missing(plan, r), weekly = everyWeek(plan, r);

  async function copy() {
    try {
      await navigator.clipboard.writeText(planText(plan, name));
      toast.success("Your plan is copied");
    } catch {
      toast.error("Your browser didn't allow copying.");
    }
  }
  async function remove() {
    setAsking(false);
    if (await erase()) { toast.success("Your plan is deleted"); go("today"); } else toast.error("Your plan couldn't be deleted. Please try again.");
  }

  return (
    <div className="space-y-8">
      {gaps.length > 0 && (
        <Panel warn>
          <p className="font-semibold">Still to fill in:</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {gaps.map((g) => <button key={g.label} type="button" onClick={() => go(g.tab)} className="rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-sm font-medium text-amber-900 hover:border-amber-400">{g.label}</button>)}
          </div>
        </Panel>
      )}

      <section className="overflow-hidden rounded-2xl border border-navy-900 bg-white shadow-card">
        <h3 className="bg-navy-900 px-5 py-3.5 font-bold text-white">{name ? `${name}'s` : "My"} {PLAN_YEAR} plan</h3>
        <dl className="divide-y divide-slate-100 px-5">
          {planLines(plan, r).map((x) => (
            <div key={x.label} className="grid gap-1 py-3 text-sm sm:grid-cols-[180px_1fr] sm:gap-4">
              <dt className="text-slate-500">{x.label}</dt>
              <dd className={x.lines.length ? "space-y-0.5 whitespace-pre-line text-navy-900" : "text-slate-400"}>{x.lines.length ? x.lines.map((l, i) => <div key={i}>{l}</div>) : "Not filled in"}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl bg-navy-900 p-6 text-white md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-500 text-navy-950"><FileSpreadsheet size={22} /></span>
          <div>
            <h3 className="font-bold">Take your plan with you</h3>
            <p className="text-sm text-slate-300">An Excel file with this page, every tab, your calendar and a monthly tracker.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-gold" disabled={downloading} onClick={() => download(false)}><Download size={16} /> {downloading ? "Preparing…" : "Download Excel"}</button>
          <button type="button" className="btn border border-white/25 text-white hover:bg-white/10" disabled={downloading} onClick={() => download(true)}>Blank template</button>
          <button type="button" className="btn border border-white/25 text-white hover:bg-white/10" onClick={copy}><Copy size={16} /> Copy as text</button>
        </div>
      </section>

      <section>
        <h3 className="font-semibold text-navy-900">{PLAN_YEAR} calendar</h3>
        <p className="text-xs text-slate-500">Made from your reviews, dates and big spends.{weekly.length > 0 && ` Every week: ${weekly.join(", ")}.`}</p>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {calendar(plan, r).map((m) => (
            <div key={m.month} className="card p-4 text-xs text-slate-700">
              <div className="mb-1 text-sm font-bold text-navy-900">{m.month}</div>
              <ul className="space-y-0.5">
                {m.reviews.map((x, i) => <li key={`r${i}`}>{x}</li>)}
                {[...m.dates, ...m.spends].map((x, i) => <li key={`d${i}`} className="font-semibold text-gold-700">{x}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-semibold text-navy-900">Quarterly check-in</h3>
        <p className="text-xs text-slate-500">Come back four times and enter what your equity portfolio is worth.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {r.checkins.map((c) => {
            const ahead = c.actual !== null && c.plan !== null ? c.actual - c.plan : null;
            return (
              <div key={c.key}>
                <FieldInput field={{ ...FIELDS.get(c.key)!, hint: c.plan === null ? "Add your planned return to see where you should be" : `On plan: ${shortInr(c.plan)}` }} value={plan.fields[c.key]} onChange={(v) => setField(c.key, v)} />
                {ahead !== null && <p className={ahead < 0 ? "mt-1 text-xs font-medium text-rose-700" : "mt-1 text-xs font-medium text-emerald-700"}>{shortInr(Math.abs(ahead))} {ahead < 0 ? "behind" : "ahead of"} plan</p>}
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h3 className="font-semibold text-navy-900">Delete this plan</h3>
        <p className="text-xs text-slate-500">Removes all your answers and check-ins. This can&apos;t be undone.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {asking ? (
            <>
              <button type="button" className="btn-danger" onClick={remove}><Trash2 size={16} /> Yes, delete everything</button>
              <button type="button" className="btn-ghost" onClick={() => setAsking(false)}>Keep my plan</button>
            </>
          ) : <button type="button" className="btn-danger" onClick={() => setAsking(true)}><Trash2 size={16} /> Delete my plan</button>}
        </div>
      </section>
    </div>
  );
}
