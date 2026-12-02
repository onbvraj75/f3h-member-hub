import type { LucideIcon } from "lucide-react";
import clsx from "clsx";
import { CountUp } from "./CountUp";

export function StatCard({
  label, value, suffix, hint, icon: Icon, accent = false, prefix,
}: {
  label: string; value: number; suffix?: string; hint?: string; icon: LucideIcon; accent?: boolean; prefix?: string;
}) {
  return (
    <div className={clsx("card relative overflow-hidden p-5", accent && "border-gold-300/60 bg-gradient-to-br from-white to-gold-50")}>
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
        <span className={clsx("grid h-9 w-9 place-items-center rounded-xl", accent ? "bg-gold-500 text-navy-950" : "bg-navy-900/5 text-navy-800")}>
          <Icon className="h-4.5 w-4.5" size={18} />
        </span>
      </div>
      <div className="mt-3 text-3xl font-bold tracking-tight text-navy-900">
        {prefix}
        <CountUp value={value} suffix={suffix} />
      </div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}
