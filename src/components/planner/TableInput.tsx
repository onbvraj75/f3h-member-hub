"use client";
import { useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { inr } from "@/lib/journal/format";
import type { TableDef } from "@/lib/planner/config";
import type { Results, Row } from "@/lib/planner/calc";
import { FieldInput } from "./FieldInput";

/** One line under a row with what we worked out from it. */
function outcome(table: string, i: number, r: Results): string | null {
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (table === "debts") {
    const d = r.debts[i];
    if (!d || d.amount <= 0) return null;
    const time = d.months === null ? "The EMI doesn't cover the interest, so this loan won't close." : `Closes in ${[d.months >= 12 && count(Math.floor(d.months / 12), "year"), d.months % 12 > 0 && count(d.months % 12, "month")].filter(Boolean).join(" ")}.`;
    return `${time} Interest is about ${inr(d.interest)} a year now.`;
  }
  if (table === "goals") {
    const g = r.goals[i];
    if (!g || g.target <= 0 || g.months <= 0) return null;
    return g.monthly > 0 ? `Invest ${inr(g.monthly)} a month for ${g.months} months.` : "Your savings should already get you there.";
  }
  return null;
}

export function TableInput({ table: t, rows, results, onChange }: { table: TableDef; rows: Row[]; results: Results; onChange: (rows: Row[]) => void }) {
  // Stable keys, so removing a row in the middle doesn't move the cursor or a half-typed number to another row.
  const ids = useRef<number[]>([]);
  const next = useRef(0);
  while (ids.current.length < rows.length) ids.current.push(next.current++);
  ids.current.length = rows.length;

  function remove(i: number) {
    ids.current.splice(i, 1);
    onChange(rows.filter((_, j) => j !== i));
  }
  return (
    <div className="space-y-3">
      {rows.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-slate-500">{t.empty}</p>}
      {rows.map((row, i) => {
        const note = outcome(t.key, i, results);
        return (
          <div key={ids.current[i]} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="flex items-start gap-2">
              <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-4">
                {t.columns.map((c, j) => (
                  <div key={c.key} className={j === 0 ? "col-span-full" : ""}>
                    <div className="mb-1 truncate text-[11px] font-semibold text-slate-500" title={c.label}>{c.label}</div>
                    <FieldInput compact field={c} value={row[c.key]} onChange={(v) => onChange(rows.map((r, k) => (k === i ? { ...r, [c.key]: v } : r)))} />
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => remove(i)} aria-label={`Remove ${row[t.columns[0].key] || `row ${i + 1}`}`} title="Remove" className="mt-5 grid h-10 w-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 size={16} />
              </button>
            </div>
            {note && <p className="mt-2 text-xs font-medium text-navy-700">{note}</p>}
          </div>
        );
      })}
      {rows.length < t.max && (
        <button type="button" className="btn-ghost" onClick={() => onChange([...rows, {}])}><Plus size={16} /> {t.add}</button>
      )}
    </div>
  );
}
