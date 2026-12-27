"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, CloudOff, Loader2, Lock, Star } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { DISCLAIMER, FIELDS, LIFE_AREAS, PLAN_YEAR, REVIEW_YEAR, REVIEWS, TABS, type Section, type TabId } from "@/lib/planner/config";
import { compute, goalText, pastText, pct, shortInr, tabDone, valueOf, visible, type Plan, type Value } from "@/lib/planner/calc";
import { FieldInput } from "./FieldInput";
import { MyPlan } from "./MyPlan";
import { SectionResult } from "./Results";
import { TableInput } from "./TableInput";
import { usePlan, type SaveState } from "./usePlan";

function SaveBadge({ state, retry }: { state: SaveState; retry: () => void }) {
  if (state === "error")
    return <button type="button" onClick={retry} className="flex items-center gap-1.5 text-sm font-semibold text-rose-700"><CloudOff size={15} /> Not saved. Try again</button>;
  if (state === "conflict") return null;
  return (
    <span className="flex items-center gap-1.5 text-sm text-slate-500" role="status">
      {state === "saving" ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} className="text-emerald-600" /> Saved</>}
    </span>
  );
}

type Set = (key: string, v: Value) => void;

/** One line per life area, with a star for the most important. */
function LifeAreas({ plan, setField }: { plan: Plan; setField: Set }) {
  return (
    <div className="space-y-2">
      {LIFE_AREAS.map((a) => {
        const on = plan.fields.life_top === a.label;
        return (
          <div key={a.key} className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 sm:grid-cols-[170px_1fr_auto]">
            <span className="col-span-2 text-sm font-medium text-navy-900 sm:col-span-1">{a.label}</span>
            <FieldInput compact field={FIELDS.get(a.key)!} value={plan.fields[a.key]} onChange={(v) => setField(a.key, v)} />
            <button type="button" aria-pressed={on} aria-label={`${a.label} matters most`} onClick={() => setField("life_top", on ? null : a.label)} className={clsx("grid h-11 w-11 place-items-center rounded-xl border transition", on ? "border-navy-900 bg-navy-900 text-gold-400" : "border-slate-200 bg-white text-slate-500 hover:border-gold-400")}>
              <Star size={17} fill={on ? "currentColor" : "none"} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function Rhythm({ plan, setField }: { plan: Plan; setField: Set }) {
  return (
    <ul className="divide-y divide-slate-100">
      {REVIEWS.map((x) => {
        const on = valueOf(FIELDS.get(x.key)!, plan.fields[x.key]) === true;
        return (
          <li key={x.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <div className="text-sm font-medium text-navy-900">{x.label}</div>
              <div className="text-xs text-slate-500">{x.every}</div>
            </div>
            <div className="flex items-center gap-2">
              {x.monthKey && on && <div className="w-24"><FieldInput compact field={FIELDS.get(x.monthKey)!} value={plan.fields[x.monthKey]} onChange={(v) => setField(x.monthKey!, v)} /></div>}
              <button type="button" aria-pressed={on} onClick={() => setField(x.key, !on)} className={clsx("btn w-32", on ? "bg-navy-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:border-gold-400")}>{on ? <><Check size={15} className="text-gold-400" /> In my plan</> : "Add"}</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Planner({ initial, seen, startTab, memberName }: { initial: Plan; seen: string | null; startTab: TabId; memberName: string }) {
  const { plan, state, setField, setRows, flush, erase } = usePlan(initial, seen);
  const [tab, setTab] = useState<TabId>(startTab);
  const [downloading, setDownloading] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const r = useMemo(() => compute(plan), [plan]);
  const index = TABS.findIndex((t) => t.id === tab);
  const current = TABS[index];
  const name = String(plan.fields.name ?? "").trim() || memberName;
  const tiles = [
    { label: "Portfolio today", value: r.now > 0 ? shortInr(r.now) : "—" },
    { label: `${REVIEW_YEAR} return`, value: pastText(r) },
    { label: "My goal", value: goalText(r) },
    { label: "Return needed a year", value: pct(r.needed) },
  ];

  function body(s: Section) {
    if (s.id === "areas") return <LifeAreas plan={plan} setField={setField} />;
    if (s.id === "rhythm") return <Rhythm plan={plan} setField={setField} />;
    if (s.table) return <TableInput table={s.table} rows={plan.rows[s.table.key] ?? []} onChange={(rows) => setRows(s.table!.key, () => rows)} />;
    return (
      <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
        {s.fields!.filter((f) => visible(f, plan)).map((f) => (
          <FieldInput key={f.key} field={f.key === "name" ? { ...f, placeholder: memberName } : f.key === "system" && r.lowest.length ? { ...f, hint: `Your lowest scores: ${r.lowest.join(", ")}` } : f} value={plan.fields[f.key]} onChange={(v) => setField(f.key, v)} />
        ))}
      </div>
    );
  }

  useEffect(() => {
    const el = strip.current, on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2, behavior: "smooth" });
  }, [tab]);

  function go(id: TabId) {
    setTab(id);
    window.history.replaceState(null, "", id === "today" ? "/planner" : `/planner?tab=${id}`);
    top.current?.scrollIntoView({ block: "start" });
  }

  async function download(blank: boolean) {
    setDownloading(true);
    try {
      if (!blank && !(await flush())) return void toast.error("Your latest changes aren't saved yet, so the file would be out of date. Please try again.");
      const res = await fetch(`/api/planner/export${blank ? "?blank=1" : ""}`);
      if (!res.ok || !res.headers.get("content-type")?.includes("spreadsheet")) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `F3H-${PLAN_YEAR}-planner${blank ? "-blank" : ""}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      toast.error("The Excel file couldn't be made. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div ref={top} className="max-w-4xl scroll-mt-20">
      <PageHeader title={`${PLAN_YEAR} planner`} subtitle={`Look back at ${REVIEW_YEAR}, set your goal, and finish with your ${PLAN_YEAR} on one page.`} />

      <div className="grid grid-cols-2 overflow-hidden rounded-2xl bg-navy-900 text-white shadow-card lg:grid-cols-4">
        {tiles.map((t, i) => (
          <div key={t.label} className={clsx("border-white/15 px-5 py-4", i % 2 === 1 && "border-l", i > 1 && "border-t lg:border-t-0", i === 2 && "lg:border-l")}>
            <div className="text-xs text-slate-300">{t.label}</div>
            <div className="mt-0.5 text-lg font-bold sm:text-xl">{t.value}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-500"><Lock size={13} className="mt-0.5 shrink-0" /> Private to you. Other members and F3H admins can&apos;t see your answers in the hub.</p>

      {state === "conflict" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
          <span>This plan was changed in another window or device, so your last edit here wasn&apos;t saved. Reload to get the newest copy.</span>
          <a href={`/planner?tab=${tab}`} className="btn-ghost py-1.5">Reload</a>
        </div>
      )}

      <nav ref={strip} aria-label="Planner sections" className="relative mt-5 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => {
          const on = t.id === tab;
          return (
            <button key={t.id} type="button" aria-current={on ? "page" : undefined} onClick={() => go(t.id)} className={clsx("flex shrink-0 items-center gap-1 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold transition", on ? "border-gold-500 text-navy-900" : "border-transparent text-slate-500 hover:text-navy-900")}>
              {t.label}
              {tabDone(plan, t.id) && <Check size={14} strokeWidth={3} className="text-emerald-600" aria-label="Filled in" />}
            </button>
          );
        })}
      </nav>
      <div className="mt-3 flex h-5 items-center"><SaveBadge state={state} retry={() => void flush()} /></div>

      <div className="mb-6 mt-5">
        <h2 className="text-xl font-bold text-navy-900 sm:text-2xl">{tab === "plan" && name ? `${name}, this is your ${PLAN_YEAR} on one page` : current.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{current.intro}</p>
      </div>

      {tab === "plan" ? (
        <MyPlan plan={plan} r={r} name={name} go={go} setField={setField} download={download} downloading={downloading} erase={erase} />
      ) : (
        <div className="space-y-8">
          {current.sections.map((s) => (
            <section key={s.id} className="space-y-4">
              {s.title && (
                <div>
                  <h3 className="font-semibold text-navy-900">{s.title}</h3>
                  {s.detail && <p className="text-xs text-slate-500">{s.detail}</p>}
                </div>
              )}
              {body(s)}
              <SectionResult id={s.id} r={r} />
            </section>
          ))}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-200 pt-5">
        {index > 0 ? <button type="button" className="btn-ghost" onClick={() => go(TABS[index - 1].id)}><ArrowLeft size={16} /> Back</button> : <span />}
        {index < TABS.length - 1 && <button type="button" className="btn-primary" onClick={() => go(TABS[index + 1].id)}>{TABS[index + 1].id === "plan" ? "See my plan" : `Next: ${TABS[index + 1].label}`} <ArrowRight size={16} /></button>}
      </div>
      <p className="mt-6 text-xs text-slate-500">{DISCLAIMER}</p>
    </div>
  );
}
