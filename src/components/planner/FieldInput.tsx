"use client";
import { useId, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import type { Field } from "@/lib/planner/config";
import { parseAmount, shortInr, valueOf, type Value } from "@/lib/planner/calc";

type Props = { field: Field; value: Value | undefined; onChange: (v: Value) => void; compact?: boolean };

const show = (v: Value) => (typeof v === "number" ? v.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "");

function NumberInput({ field: f, value, onChange, id, compact }: Props & { id: string }) {
  const current = valueOf(f, value);
  const [draft, setDraft] = useState<string | null>(null); // what is being typed; null when not focused
  const [bad, setBad] = useState<string | null>(null);

  const input = useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  // Select the old amount before the first key press can land, so typing replaces it.
  useLayoutEffect(() => { if (editing) input.current?.select(); }, [editing]);

  function type(raw: string) {
    setDraft(raw);
    const n = parseAmount(raw);
    if (n === undefined) return setBad(raw === "-" ? null : "Enter a number, like 50,000 or 5L");
    if (n !== null && n < 0 && !f.signed) return setBad("This can't be negative");
    if (n !== null && f.max && Math.abs(n) > f.max) return setBad(`Enter ${f.max} or less`);
    setBad(null);
    onChange(n);
  }
  const big = f.kind === "money" && typeof current === "number" && Math.abs(current) >= 100000;
  return (
    <div>
      <div className="relative">
        {f.kind === "money" && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>}
        <input
          ref={input}
          id={id}
          className={clsx("input text-right tabular-nums", f.kind === "money" && "pl-7", f.kind === "percent" && "pr-8", bad && "border-rose-400")}
          inputMode={f.signed || f.kind === "money" ? "text" : "decimal"}
          autoComplete="off"
          value={draft ?? show(current)}
          placeholder="0"
          aria-label={compact ? f.label : undefined}
          aria-invalid={!!bad}
          onFocus={() => setDraft(typeof current === "number" ? String(current) : "")}
          onChange={(e) => type(e.target.value)}
          onBlur={() => { setDraft(null); setBad(null); }}
        />
        {f.kind === "percent" && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>}
      </div>
      {bad ? <p className="mt-1 text-right text-[11px] text-rose-600">{bad}</p> : big && <p className="mt-1 text-right text-[11px] font-medium text-slate-500">{shortInr(current as number)}</p>}
    </div>
  );
}

function Control(props: Props & { id: string }) {
  const { field: f, value, onChange, id, compact } = props;
  switch (f.kind) {
    case "money":
    case "percent":
    case "number":
      return <NumberInput {...props} />;
    case "long":
      return <textarea id={id} className="input min-h-[76px] resize-y" rows={2} maxLength={1500} placeholder={f.placeholder} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "choice":
      return (
        <select id={id} className={clsx("input", !value && "text-slate-400")} aria-label={compact ? f.label : undefined} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">Choose</option>
          {f.options!.map((o) => <option key={o} value={o} className="text-slate-900">{o}</option>)}
        </select>
      );
    case "rating":
      return (
        <div className="flex gap-1.5" role="group" aria-label={f.label}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={value === n}
              aria-label={`${n} out of 5`}
              onClick={() => onChange(value === n ? null : n)}
              className={clsx("h-10 w-10 rounded-xl border text-sm font-semibold transition", value === n ? "border-gold-500 bg-gold-500 text-navy-950" : "border-slate-200 bg-white text-slate-500 hover:border-gold-400")}
            >
              {n}
            </button>
          ))}
        </div>
      );
    case "check":
      return (
        <button
          id={id}
          type="button"
          role="checkbox"
          aria-checked={value === true}
          aria-label={f.label}
          onClick={() => onChange(value !== true)}
          className={clsx("grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 transition", value === true ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 bg-white text-transparent hover:border-gold-400")}
        >
          <Check size={16} strokeWidth={3} />
        </button>
      );
    default:
      return <input id={id} className="input" maxLength={200} autoComplete="off" placeholder={f.placeholder} aria-label={compact ? f.label : undefined} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
  }
}

export function FieldInput(props: Props) {
  const id = useId();
  const { field: f, compact } = props;
  if (compact) return <Control {...props} id={id} />;
  if (f.kind === "check")
    return (
      <div className="flex items-start gap-3 sm:col-span-2">
        <Control {...props} id={id} />
        <label htmlFor={id} className="cursor-pointer pt-1.5 text-sm text-slate-700">{f.label}</label>
      </div>
    );
  if (f.kind === "rating")
    return (
      <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-medium text-navy-900">{f.label}</span>
        <Control {...props} id={id} />
      </div>
    );
  return (
    <div className={clsx("flex flex-col", f.kind === "long" && "sm:col-span-2")}>
      <label htmlFor={id} className="mb-1.5 text-sm font-medium text-navy-900">{f.label}</label>
      <Control {...props} id={id} />
      {f.hint && <p className="mt-1 text-xs text-slate-500">{f.hint}</p>}
    </div>
  );
}
