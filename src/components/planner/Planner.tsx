"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, CloudOff, Download, Loader2, Lock } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { DISCLAIMER, PLAN_YEAR, QUARTERS, REVIEW_YEAR, TABLES, TABS, type TabId } from "@/lib/planner/config";
import { compute, progress, type Check as HealthCheck, type Plan } from "@/lib/planner/calc";
import { FieldInput } from "./FieldInput";
import { Insights } from "./Insights";
import { Summary } from "./Summary";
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

export function Planner({ initial, seen, startTab }: { initial: Plan; seen: string | null; startTab: TabId }) {
  const { plan, state, setField, setRows, flush } = usePlan(initial, seen);
  const [tab, setTab] = useState<TabId>(startTab);
  const [downloading, setDownloading] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const r = useMemo(() => compute(plan), [plan]);
  const index = TABS.findIndex((t) => t.id === tab);
  const current = TABS[index];

  useEffect(() => {
    const el = strip.current, on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollTo({ left: on.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2, behavior: "smooth" });
  }, [tab]);

  function go(id: TabId) {
    setTab(id);
    window.history.replaceState(null, "", id === "review" ? "/planner" : `/planner?tab=${id}`);
    top.current?.scrollIntoView({ block: "start" });
  }

  function addAction(c: HealthCheck) {
    if ((plan.rows.actions ?? []).length >= TABLES.get("actions")!.max) return void toast.error("Your action list is full. Remove one first.");
    setRows("actions", (rows) => [...rows, { what: c.action!, area: c.area, when: QUARTERS[0] }]);
    toast.success("Added to your action plan");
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
    <div ref={top} className="scroll-mt-20">
      <PageHeader
        title={`${PLAN_YEAR} financial planner`}
        subtitle={`Review ${REVIEW_YEAR}, then decide what to focus on in ${PLAN_YEAR}.`}
        actions={
          <div className="flex items-center gap-4">
            <SaveBadge state={state} retry={() => void flush()} />
            <button type="button" className="btn-ghost" disabled={downloading} onClick={() => download(false)}><Download size={16} /> Excel</button>
          </div>
        }
      />

      {state === "conflict" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
          <span>This plan was changed in another window or device, so your last edit here wasn&apos;t saved. Reload to get the newest copy.</span>
          <a href={`/planner?tab=${tab}`} className="btn-ghost py-1.5">Reload</a>
        </div>
      )}

      <nav ref={strip} aria-label="Planner sections" className="relative mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        {TABS.map((t) => {
          const p = progress(plan, t.id), done = p.total > 0 && p.done === p.total, on = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              aria-current={on ? "page" : undefined}
              onClick={() => go(t.id)}
              className={clsx("flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition", on ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-50")}
            >
              {t.label}
              {done ? <Check size={14} strokeWidth={3} className={on ? "text-gold-400" : "text-emerald-600"} aria-label="All sections started" /> : p.done > 0 && <span className={clsx("text-[11px] font-medium", on ? "text-slate-300" : "text-slate-400")}>{p.done}/{p.total}</span>}
            </button>
          );
        })}
      </nav>

      <div className="mb-5">
        <h2 className="text-xl font-bold text-navy-900">{current.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{current.intro}</p>
      </div>

      {tab === "summary" ? (
        <Summary plan={plan} r={r} go={go} addAction={addAction} download={download} downloading={downloading} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-6">
            {current.sections.map((s) => (
              <section key={s.id} className="card p-5 sm:p-6">
                <h3 className="font-bold text-navy-900">{s.title}</h3>
                {s.detail && <p className="mt-0.5 text-sm text-slate-500">{s.detail}</p>}
                <div className="mt-4">
                  {s.table ? (
                    <TableInput table={s.table} rows={plan.rows[s.table.key] ?? []} results={r} onChange={(rows) => setRows(s.table!.key, () => rows)} />
                  ) : (
                    <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                      {s.fields!.map((f) => <FieldInput key={f.key} field={f} value={plan.fields[f.key]} onChange={(v) => setField(f.key, v)} />)}
                    </div>
                  )}
                </div>
              </section>
            ))}
          </div>
          <Insights tab={tab} r={r} />
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        {index > 0 ? <button type="button" className="btn-ghost" onClick={() => go(TABS[index - 1].id)}><ArrowLeft size={16} /> {TABS[index - 1].label}</button> : <span />}
        {index < TABS.length - 1 && <button type="button" className="btn-primary" onClick={() => go(TABS[index + 1].id)}>{TABS[index + 1].label} <ArrowRight size={16} /></button>}
      </div>
      <p className="mt-6 flex items-start gap-1.5 text-xs text-slate-500"><Lock size={13} className="mt-0.5 shrink-0" /> <span>Private to you. Other members and F3H admins can&apos;t see your plan in the hub.{tab !== "summary" && ` ${DISCLAIMER}`}</span></p>
    </div>
  );
}
