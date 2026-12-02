import Link from "next/link";
import { CalendarClock, ArrowRight, Radio } from "lucide-react";
import { Countdown } from "@/components/ui/Countdown";
import { SESSION_LABEL, sessionPhase } from "@/lib/hub";
import { formatDateTime } from "@/lib/time";
import type { Session } from "@/lib/types";

export function NextMeetingCard({ session, attended }: { session: Session | null; attended: boolean }) {
  if (!session) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-navy-900 p-6 text-white">
        <div className="flex items-center gap-2 text-sm text-slate-300"><CalendarClock size={16} /> Next meeting</div>
        <p className="mt-4 text-lg font-semibold">No meeting is scheduled yet.</p>
        <p className="mt-1 text-sm text-slate-400">The admin will publish the next Saturday or Monday meeting soon.</p>
      </div>
    );
  }
  const phase = sessionPhase(session);
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 p-6 text-white shadow-xl shadow-navy-900/20">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold-500/20 blur-3xl" />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-300">
            {phase === "open" ? (
              <span className="pill bg-emerald-500/20 text-emerald-300"><Radio size={12} className="animate-pulseDot" /> Check-in open</span>
            ) : (
              <span className="pill bg-white/10 text-slate-200"><CalendarClock size={12} /> Next meeting</span>
            )}
            <span>{SESSION_LABEL[session.session_type]}</span>
          </div>
          <h2 className="mt-3 text-2xl font-bold">{session.title}</h2>
          <p className="mt-1 text-sm text-slate-300">{formatDateTime(session.starts_at)} IST · <span className="font-semibold text-gold-300">+{session.points} pts</span></p>
        </div>
        <div className="flex flex-col items-start gap-4 md:items-end">
          {phase === "open" ? (
            <div className="text-sm text-slate-300">Closes in <span className="font-semibold text-white"><Countdown to={session.checkin_closes_at} compact /></span></div>
          ) : (
            <Countdown to={session.starts_at} />
          )}
          {attended ? (
            <span className="pill bg-gold-500 text-navy-950">✓ You're marked present</span>
          ) : (
            <Link href="/attendance" className="btn-gold">
              {phase === "open" ? "Mark me present" : "Go to attendance"} <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
