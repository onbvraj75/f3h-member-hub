"use client";
import clsx from "clsx";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, CircleDashed, Download, FileSpreadsheet, Plus, TrendingUp } from "lucide-react";
import { DISCLAIMER, PLAN_YEAR, REVIEW_YEAR, type TabId } from "@/lib/planner/config";
import { answered, byUrgency, healthChecks, healthScore, shortInr, type Check as HealthCheck, type Plan, type Results, type Status } from "@/lib/planner/calc";
import { freedomText, Meter, share } from "./Insights";

const LOOK: Record<Status, { word: string; tone: string; icon: typeof Check }> = {
  focus: { word: "Focus", tone: "bg-rose-50 text-rose-700", icon: AlertTriangle },
  improve: { word: "Improve", tone: "bg-amber-50 text-amber-800", icon: TrendingUp },
  good: { word: "Good", tone: "bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
  todo: { word: "Fill in", tone: "bg-slate-100 text-slate-600", icon: CircleDashed },
};

type Props = { plan: Plan; r: Results; go: (tab: TabId) => void; addAction: (c: HealthCheck) => void; download: (blank: boolean) => void; downloading: boolean };

export function Summary({ plan, r, go, addAction, download, downloading }: Props) {
  const checks = byUrgency(healthChecks(plan, r));
  const score = healthScore(checks);
  const judged = checks.filter((c) => c.status !== "todo").length;
  const t = (key: string) => (plan.fields[key] as string) || "";
  const planned = new Set((plan.rows.actions ?? []).map((a) => a.what));
  const actions = (plan.rows.actions ?? []).filter((a) => answered(a.what));
  const focus = [t("a_1"), t("a_2"), t("a_3")].filter(Boolean);
  const stats = [
    { label: "Net worth", value: shortInr(r.netWorth), hint: r.nwChange === null ? `${shortInr(r.owed)} owed` : `${r.nwChange >= 0 ? "Up" : "Down"} ${shortInr(Math.abs(r.nwChange))} in ${REVIEW_YEAR}` },
    { label: `Saved in ${REVIEW_YEAR}`, value: share(r.saveRate26), hint: r.in26 ? `${shortInr(r.left26)} of ${shortInr(r.in26)}` : "of your income" },
    { label: `Investing in ${PLAN_YEAR}`, value: shortInr(r.investing), hint: `a month · ${share(r.investRate)} of income` },
    { label: "Freedom year", value: freedomText(r), hint: r.freedomNumber > 0 ? `Your number is ${shortInr(r.freedomNumber)}` : "Fill in your budget first" },
  ];
  const notes: [string, string][] = [["I will stop", t("a_stop")], ["I will start", t("a_start")], ["I will continue", t("a_keep")], [`Lesson from ${REVIEW_YEAR}`, t("r_lesson")]];

  return (
    <div className="space-y-6">
      <section className="card grid gap-6 bg-gradient-to-br from-white to-gold-50 p-6 md:grid-cols-[220px_1fr] md:items-center">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Health score</div>
          <div className="mt-1 flex items-baseline gap-1"><span className="text-5xl font-bold tracking-tight text-navy-900">{score ?? "—"}</span><span className="text-sm font-semibold text-slate-400">/ 100</span></div>
          <div className="mt-3"><Meter value={(score ?? 0) / 100} label="Health score" /></div>
          <p className="mt-2 text-xs text-slate-500">{score === null ? "Fill in a few more tabs to see your score." : `Based on ${judged} of ${checks.length} checks`}</p>
        </div>
        <div>
          <h2 className="text-lg font-bold text-navy-900">{t("a_word") ? `${PLAN_YEAR}: ${t("a_word")}` : `Your focus for ${PLAN_YEAR}`}</h2>
          {focus.length ? (
            <ol className="mt-3 space-y-2">
              {focus.map((f, i) => <li key={i} className="flex items-start gap-3 text-sm text-slate-700"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy-900 text-xs font-bold text-white">{i + 1}</span><span className="pt-0.5">{f}</span></li>)}
            </ol>
          ) : (
            <button type="button" className="btn-ghost mt-3" onClick={() => go("action")}>Choose your top three <ArrowRight size={16} /></button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s.label}</div>
            <div className={clsx("mt-2 font-bold tracking-tight text-navy-900", s.value.length > 11 ? "text-lg" : "text-2xl")}>{s.value}</div>
            <div className="mt-1 text-xs text-slate-500">{s.hint}</div>
          </div>
        ))}
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-navy-900">What needs your attention</h2>
          <p className="text-xs text-slate-500">Most urgent first. Add any of these to your action plan.</p>
        </div>
        <ul className="divide-y divide-slate-100">
          {checks.map((c) => {
            const look = LOOK[c.status], Icon = look.icon, added = !!c.action && planned.has(c.action);
            return (
              <li key={c.key} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
                <span className={clsx("pill w-24 shrink-0 justify-center", look.tone)}><Icon size={12} /> {look.word}</span>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-navy-900">{c.label}</div>
                  <div className="text-xs text-slate-600">{c.detail}</div>
                </div>
                <div className="flex gap-2">
                  {c.action && (
                    <button type="button" className="btn-ghost px-3 py-1.5 text-xs" disabled={added} onClick={() => addAction(c)}>{added ? <><Check size={14} /> In my plan</> : <><Plus size={14} /> Add to my actions</>}</button>
                  )}
                  <button type="button" className="btn-ghost px-3 py-1.5 text-xs" onClick={() => go(c.tab)} aria-label={`Open ${c.label}`}>Open</button>
                </div>
              </li>
            );
          })}
        </ul>
        {r.lowRatings.length > 0 && (
          <p className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-600">You rated yourself lowest in {REVIEW_YEAR} on: {r.lowRatings.map((x) => `${x.label.toLowerCase()} (${x.score}/5)`).join(" and ")}.</p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-bold text-navy-900">Actions <span className="font-normal text-slate-400">· {r.actionsDone} of {r.actionsTotal} done</span></h2>
          {actions.length === 0 ? <p className="mt-3 text-sm text-slate-500">Nothing here yet. Add actions from the list above.</p> : (
            <ul className="mt-3 space-y-2 text-sm">
              {actions.map((a, i) => (
                <li key={i} className="flex items-start gap-2">
                  {a.done ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-label="Done" /> : <CircleDashed size={16} className="mt-0.5 shrink-0 text-slate-400" aria-label="Not done" />}
                  <span className={clsx("flex-1", a.done ? "text-slate-500" : "text-slate-800")}>{a.what}</span>
                  {a.when && <span className="whitespace-nowrap text-xs text-slate-500">{a.when}</span>}
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="mt-4 text-sm font-medium text-gold-700 hover:text-gold-600" onClick={() => go("action")}>Edit my action plan →</button>
        </section>
        <section className="card p-5">
          <h2 className="font-bold text-navy-900">Promises to myself</h2>
          <dl className="mt-3 space-y-3 text-sm">
            {notes.map(([label, value]) => (
              <div key={label}><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className={clsx("whitespace-pre-line", value ? "text-slate-800" : "text-slate-400")}>{value || "Not written yet"}</dd></div>
            ))}
          </dl>
        </section>
      </div>

      <section className="card flex flex-col gap-4 bg-navy-900 p-6 text-white md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-500 text-navy-950"><FileSpreadsheet size={22} /></span>
          <div>
            <h2 className="font-bold">Take your plan with you</h2>
            <p className="text-sm text-slate-300">An Excel file with every tab, live formulas and a month-by-month tracker for {PLAN_YEAR}.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-gold" disabled={downloading} onClick={() => download(false)}><Download size={16} /> {downloading ? "Preparing…" : "Download my plan"}</button>
          <button type="button" className="btn border border-white/25 text-white hover:bg-white/10" disabled={downloading} onClick={() => download(true)}>Blank template</button>
        </div>
      </section>
      <p className="text-xs text-slate-500">{DISCLAIMER}</p>
    </div>
  );
}
