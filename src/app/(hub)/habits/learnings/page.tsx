import Link from "next/link";
import { Lightbulb, Lock, Pencil, Share2, Users } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { editableFrom, loadHabits, loadSharedLearnings, type Learning, type SharedLearning } from "@/lib/habits/load";
import { LEARNING_PROMPTS } from "@/lib/habits/config";
import { formatWeekRange } from "@/lib/time";
import { HabitShell, HabitsSetupNeeded } from "@/components/habits/HabitShell";
import { Avatar } from "@/components/ui/Avatar";

export const metadata = { title: "Weekly learnings · F3H" };

const weekRange = (monday: string) => formatWeekRange(new Date(monday + "T00:00:00+05:30"));

function Body({ l }: { l: Pick<Learning, "learned" | "mistake" | "next_step"> }) {
  return (
    <div className="space-y-3 text-sm">
      <p className="whitespace-pre-line font-medium text-navy-900">{l.learned}</p>
      {l.mistake && (
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{LEARNING_PROMPTS.mistake.label}</div>
          <p className="whitespace-pre-line text-slate-600">{l.mistake}</p>
        </div>
      )}
      {l.next_step && (
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{LEARNING_PROMPTS.next_step.label}</div>
          <p className="whitespace-pre-line text-slate-600">{l.next_step}</p>
        </div>
      )}
    </div>
  );
}

export default async function LearningsPage() {
  const [viewer, data, wall] = await Promise.all([getViewer(), loadHabits(), loadSharedLearnings()]);
  if (data.setupNeeded) return <HabitShell><HabitsSetupNeeded /></HabitShell>;
  const mine = data.learnings;
  const openFrom = editableFrom(data.thisMonday);
  const others: SharedLearning[] = wall.filter((l) => l.member_id !== viewer.member?.id);

  return (
    <HabitShell
      actions={<Link href="/habits#learning" className="btn-gold"><Lightbulb size={16} /> Write this week&apos;s learning</Link>}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-bold text-navy-900"><Lock size={16} className="text-slate-400" /> My learnings <span className="text-sm font-normal text-slate-400">({mine.length})</span></h2>
          {mine.length === 0 ? (
            <div className="card p-6 text-sm text-slate-500">
              Nothing yet. At the end of each week, write the one thing the market taught you. In a few months it becomes your own investing rule book.
            </div>
          ) : (
            <ol className="space-y-4">
              {mine.map((l) => (
                <li key={l.week_start} className="card p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-gold-700">{weekRange(l.week_start)}</span>
                    <span className="flex items-center gap-2">
                      {l.shared ? <span className="pill bg-emerald-50 text-emerald-700"><Share2 size={11} /> Shared</span> : <span className="pill bg-slate-100 text-slate-500"><Lock size={11} /> Private</span>}
                      {l.week_start >= openFrom && (
                        <Link href={l.week_start === data.thisMonday ? "/habits" : `/habits?w=${l.week_start}`} className="text-slate-400 hover:text-navy-900" title="Edit"><Pencil size={14} /></Link>
                      )}
                    </span>
                  </div>
                  <Body l={l} />
                </li>
              ))}
            </ol>
          )}
        </section>

        <section>
          <h2 className="mb-3 flex items-center gap-2 font-bold text-navy-900"><Users size={16} className="text-gold-500" /> From F3H members</h2>
          {others.length === 0 ? (
            <div className="card p-6 text-sm text-slate-500">No shared learnings yet. Tick &quot;Share with F3H members&quot; on yours to start the wall.</div>
          ) : (
            <ol className="space-y-4">
              {others.map((l) => (
                <li key={`${l.member_id}-${l.week_start}`} className="card p-5">
                  <div className="mb-3 flex items-center gap-3">
                    <Avatar name={l.full_name} size="sm" />
                    <div>
                      <div className="text-sm font-semibold text-navy-900">{l.full_name}</div>
                      <div className="text-[11px] text-slate-400">{weekRange(l.week_start)}</div>
                    </div>
                  </div>
                  <Body l={l} />
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </HabitShell>
  );
}
