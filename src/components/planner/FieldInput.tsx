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
    <div className="relative">
      <div className="relative">
        {f.kind === "money" && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>}
        <input
          ref={input}
          id={id}
          className={clsx("input text-right tabular-nums", f.kind === "money" && "pl-7", f.kind === "percent" && "pr-8", bad && "border-rose-400")}
          inputMode={f.signed || f.kind === "money" ? "text" : "decimal"}
          autoComplete="off"
          value={draft ?? show(current)}
          placeholder={compact ? f.placeholder : undefined}
          aria-label={compact ? f.label : undefined}
          aria-invalid={!!bad}
          onFocus={() => setDraft(typeof current === "number" ? String(current) : "")}
          onChange={(e) => type(e.target.value)}
          onBlur={() => { setDraft(null); setBad(null); }}
        />
        {f.kind === "percent" && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">%</span>}
      </div>
      {bad ? <p className="mt-1 text-right text-[11px] text-rose-600">{bad}</p> : big && !compact && <p className="absolute right-1 top-full text-[11px] font-medium text-slate-500">{shortInr(current as number)}</p>}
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
        <select id={id} className={clsx("input", !valueOf(f, value) && "text-slate-400")} aria-label={compact ? f.label : undefined} value={(valueOf(f, value) as string) ?? ""} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">{compact ? (f.placeholder ?? "Choose") : "Choose"}</option>
          {f.options!.map((o) => <option key={o} value={o} className="text-slate-900">{o}</option>)}
        </select>
      );
    case "pick":
    case "chips": {
      const many = f.kind === "chips", current = valueOf(f, value);
      const on = (o: string) => (many ? ((current as string[] | null) ?? []).includes(o) : current === o);
      const full = many && !!f.max && ((current as string[] | null) ?? []).length >= f.max;
      const toggle = (o: string) => (many ? onChange(on(o) ? (current as string[]).filter((x) => x !== o) : [...((current as string[] | null) ?? []), o]) : onChange(on(o) ? null : o));
      return (
        <div role="group" aria-labelledby={`${id}-label`} className={clsx(f.options!.some((o) => o.length > 34) ? "grid gap-2 sm:grid-cols-2" : "flex flex-wrap gap-2")}>
          {f.options!.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={on(o)}
              disabled={full && !on(o)}
              onClick={() => toggle(o)}
              className={clsx("flex items-center gap-2 rounded-xl border px-4 py-2.5 text-left text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50", on(o) ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-gold-400")}
            >
              {on(o) && <Check size={15} strokeWidth={3} className="shrink-0 text-gold-400" />}
              {o}
            </button>
          ))}
        </div>
      );
    }
    case "slider": {
      const n = (valueOf(f, value) as number | null) ?? 0;
      return <input id={id} type="range" min={0} max={100} step={5} value={n} aria-valuetext={`${n}%`} onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full cursor-pointer accent-navy-900" />;
    }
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
              className={clsx("h-10 w-10 rounded-xl border text-sm font-semibold transition", value === n ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-500 hover:border-gold-400")}
            >
              {n}
            </button>
          ))}
        </div>
      );
    default:
      return <input id={id} className="input" maxLength={200} autoComplete="off" placeholder={f.placeholder} aria-label={compact ? f.label : undefined} value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
  }
}

export function FieldInput(props: Props) {
  const id = useId();
  const { field: f, compact } = props;
  if (compact) return <Control {...props} id={id} />;
  if (f.kind === "pick" || f.kind === "chips")
    return (
      <div className="sm:col-span-2">
        <h3 id={`${id}-label`} className="font-semibold text-navy-900">{f.label}</h3>
        {f.hint && <p className="text-xs text-slate-500">{f.hint}</p>}
        <div className="mt-3"><Control {...props} id={id} /></div>
      </div>
    );
  if (f.kind === "rating")
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 last:border-0 sm:col-span-2">
        <span className="text-sm font-medium text-navy-900">{f.label}</span>
        <Control {...props} id={id} />
      </div>
    );
  return (
    <div className={clsx("flex flex-col justify-end", f.kind === "long" && "sm:col-span-2")}>
      <label htmlFor={id} className="text-sm font-medium text-navy-900">{f.kind === "slider" ? `${f.label}: ${valueOf(f, props.value) ?? 0}%` : f.label}</label>
      {f.hint && <p className="text-xs text-slate-500">{f.hint}</p>}
      <div className="mt-1.5"><Control {...props} id={id} /></div>
    </div>
  );
}
