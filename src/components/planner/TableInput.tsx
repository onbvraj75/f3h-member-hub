"use client";
import { useRef } from "react";
import { Plus, X } from "lucide-react";
import type { TableDef } from "@/lib/planner/config";
import type { Row } from "@/lib/planner/calc";
import { FieldInput } from "./FieldInput";

// Width of each column by how many there are: phone (of 6) and wider screens (of 12).
const SPANS: Record<number, string[]> = {
  2: ["col-span-6 md:col-span-8", "col-span-6 md:col-span-4"],
  3: ["col-span-6 md:col-span-6", "col-span-3 md:col-span-3", "col-span-3 md:col-span-3"],
  4: ["col-span-6 md:col-span-5", "col-span-2", "col-span-2", "col-span-2 md:col-span-3"],
};

export function TableInput({ table: t, rows, onChange }: { table: TableDef; rows: Row[]; onChange: (rows: Row[]) => void }) {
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
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={ids.current[i]} className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2 md:border-0 md:bg-transparent md:p-0">
          <div className="grid flex-1 grid-cols-6 gap-2 md:grid-cols-12">
            {t.columns.map((c, j) => (
              <div key={c.key} className={SPANS[t.columns.length][j]}>
                <FieldInput compact field={{ ...c, placeholder: c.placeholder ?? c.label }} value={row[c.key]} onChange={(v) => onChange(rows.map((r, k) => (k === i ? { ...r, [c.key]: v } : r)))} />
              </div>
            ))}
          </div>
          <button type="button" onClick={() => remove(i)} aria-label={`Remove ${row.what || `row ${i + 1}`}`} title="Remove" className="grid h-11 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:text-rose-600">
            <X size={16} />
          </button>
        </div>
      ))}
      {rows.length < t.max && (
        <button type="button" className="btn-ghost" onClick={() => onChange([...rows, {}])}><Plus size={16} /> {t.add}</button>
      )}
    </div>
  );
}
