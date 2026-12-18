import { Target } from "lucide-react";
import type { Habit } from "@/lib/habits/config";

export function FocusHint({ habit, rate }: { habit: Habit; rate: number }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-gold-300/60 bg-gold-50 p-4">
      <Target size={18} className="mt-0.5 shrink-0 text-gold-600" />
      <div className="text-sm">
        <div className="font-semibold text-navy-900">Focus habit: {habit.title}</div>
        <div className="text-xs text-slate-600">
          Your weakest habit over the last 4 weeks ({Math.round(rate * 100)}% done). {habit.why}
        </div>
      </div>
    </div>
  );
}
