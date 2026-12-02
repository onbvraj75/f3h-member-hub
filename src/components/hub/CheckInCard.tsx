"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { toast } from "sonner";
import { CheckCircle2, KeyRound, Loader2, Lock, Radio, CalendarClock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Countdown } from "@/components/ui/Countdown";
import { SESSION_LABEL, sessionPhase } from "@/lib/hub";
import { formatDateTime, formatTime } from "@/lib/time";
import type { Session } from "@/lib/types";

export function CheckInCard({ session, attended, canCheckIn }: { session: Session | null; attended: boolean; canCheckIn: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(attended);
  const [error, setError] = useState<string | null>(null);

  if (!session) {
    return (
      <div className="card p-8 text-center">
        <CalendarClock className="mx-auto text-slate-300" size={40} />
        <h2 className="mt-4 text-lg font-semibold text-navy-900">No meeting scheduled</h2>
        <p className="mt-1 text-sm text-slate-500">When the next meeting is published you can check in here.</p>
      </div>
    );
  }

  const phase = sessionPhase(session);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { data, error } = await createClient().rpc("check_in", { session_code: code });
    setBusy(false);
    if (error) return setError(error.message);
    const res = data as { points: number; title: string; early: boolean };
    setDone(true);
    confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 }, colors: ["#E0A526", "#F2C96A", "#0B1B3F", "#ffffff"] });
    toast.success(`+${res.points} pts! You're marked present for ${res.title}.`);
    if (res.early) toast("Early Bird badge unlocked 🌅");
    router.refresh();
  }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 p-6 text-white shadow-2xl shadow-navy-900/30 sm:p-10">
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold-500/20 blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {phase === "open" && <span className="pill bg-emerald-500/20 text-emerald-300"><Radio size={12} className="animate-pulseDot" /> Check-in open</span>}
            {phase === "upcoming" && <span className="pill bg-white/10 text-slate-200"><CalendarClock size={12} /> Upcoming</span>}
            {phase === "closed" && <span className="pill bg-rose-500/20 text-rose-200"><Lock size={12} /> Closed</span>}
            <span className="text-sm text-slate-300">{SESSION_LABEL[session.session_type]}</span>
          </div>
          <h2 className="mt-4 text-3xl font-bold tracking-tight">{session.title}</h2>
          <p className="mt-2 text-slate-300">{formatDateTime(session.starts_at)} IST</p>
          <div className="mt-6 inline-flex items-baseline gap-2 rounded-2xl bg-gold-500/15 px-4 py-2 ring-1 ring-gold-500/30">
            <span className="text-3xl font-black text-gold-300">+{session.points}</span>
            <span className="text-sm font-semibold text-gold-200">points</span>
          </div>
          <p className="mt-6 text-xs text-slate-400">
            Check-in opens {formatTime(session.checkin_opens_at)} and closes {formatTime(session.checkin_closes_at)} IST.
          </p>
        </div>

        <div className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10 backdrop-blur">
          {done ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto text-gold-400" size={56} />
              <h3 className="mt-4 text-xl font-bold">You're marked present</h3>
              <p className="mt-1 text-sm text-slate-300">+{session.points} points added to this week's total.</p>
            </div>
          ) : phase === "upcoming" ? (
            <div className="py-2 text-center">
              <p className="mb-4 text-sm text-slate-300">Check-in opens in</p>
              <div className="flex justify-center"><Countdown to={session.checkin_opens_at} /></div>
              <p className="mt-6 text-xs text-slate-400">The host will share a 6-character code during the meeting.</p>
            </div>
          ) : phase === "closed" ? (
            <div className="py-6 text-center">
              <Lock className="mx-auto text-slate-400" size={40} />
              <p className="mt-4 text-sm text-slate-300">Check-in for this meeting has closed. If you attended but couldn't check in, ask the admin to add you.</p>
            </div>
          ) : (
            <form onSubmit={submit}>
              <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-white" htmlFor="code">
                <KeyRound size={16} className="text-gold-400" /> Enter the meeting code
              </label>
              <input
                id="code"
                autoFocus
                autoComplete="off"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                placeholder="ABC123"
                className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-4 text-center text-3xl font-black uppercase tracking-[0.4em] text-white placeholder:text-white/20 focus:border-gold-400 focus:outline-none focus:ring-4 focus:ring-gold-500/20"
              />
              {error && <p className="mt-3 rounded-lg bg-rose-500/15 px-3 py-2 text-sm text-rose-200">{error}</p>}
              <button className="btn-gold mt-4 w-full py-3.5 text-base" disabled={busy || code.length !== 6 || !canCheckIn}>
                {busy ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={18} />} Mark me present
              </button>
              <p className="mt-3 text-center text-xs text-slate-400">
                Closes in <Countdown to={session.checkin_closes_at} compact />
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
