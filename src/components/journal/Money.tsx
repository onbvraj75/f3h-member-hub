import clsx from "clsx";
import { pct, signedInr, tone } from "@/lib/journal/format";

/** A ₹ profit/loss figure in green or red, with an optional % underneath. */
export function PnL({ value, percent, digits = 0, className }: { value: number | null; percent?: number | null; digits?: number; className?: string }) {
  return (
    <span className={clsx("tabular-nums font-semibold", tone(value), className)}>
      {signedInr(value, digits)}
      {percent !== undefined && <span className="ml-1 text-xs font-medium opacity-80">({pct(percent)})</span>}
    </span>
  );
}
