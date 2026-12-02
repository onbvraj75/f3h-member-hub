import { Award, Flame, Sunrise } from "lucide-react";
import clsx from "clsx";
import type { Badge } from "@/lib/hub";

const ICON = { perfect: Award, early: Sunrise } as Record<string, typeof Award>;
const TONE = {
  gold: "bg-gold-100 text-gold-700 ring-gold-300/60",
  navy: "bg-navy-900/5 text-navy-800 ring-navy-900/10",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
};

export function BadgeChip({ badge, small = false }: { badge: Badge; small?: boolean }) {
  const Icon = ICON[badge.key] ?? Flame;
  return (
    <span title={badge.hint} className={clsx("pill ring-1", TONE[badge.tone], small && "px-2 py-0 text-[10px]")}>
      <Icon size={small ? 11 : 13} />
      {badge.label}
    </span>
  );
}
