"use client";
import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Countdown } from "@/components/ui/Countdown";
import { Logo } from "@/components/ui/Logo";
import { sessionPhase } from "@/lib/hub";
import type { Session } from "@/lib/types";

export function Presenter({ session, code }: { session: Session; code: string }) {
  const [count, setCount] = useState<number | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    const supabase = createClient();
    const load = () => supabase.rpc("session_checkin_count", { p_session_id: session.id }).then(({ data }) => setCount((data as number) ?? 0));
    load();
    const t = setInterval(() => { load(); tick((n) => n + 1); }, 5000);
    return () => clearInterval(t);
  }, [session.id]);
  const phase = sessionPhase(session);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-navy-950 p-8 text-white sm:p-12">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[600px] w-[600px] rounded-full bg-gold-500/10 blur-3xl" />
      <div className="relative flex items-center justify-between">
        <Logo subtitle="Attendance check-in" />
        <div className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-lg font-semibold">
          <Users size={20} className="text-gold-400" /> <span className="tabular-nums">{count ?? "–"}</span> checked in
        </div>
      </div>
      <div className="relative m-auto text-center">
        <div className="text-xl text-slate-300 sm:text-2xl">{session.title}</div>
        <div className="mt-2 text-sm uppercase tracking-[0.3em] text-slate-500">Open the F3H Member Hub and enter</div>
        <div className="mt-8 flex justify-center gap-2 sm:gap-4">
          {code.split("").map((ch, i) => (
            <div key={i} className="grid h-24 w-16 place-items-center rounded-2xl bg-white/10 font-mono text-6xl font-black text-gold-300 ring-1 ring-white/15 sm:h-40 sm:w-28 sm:text-8xl">{ch}</div>
          ))}
        </div>
        <div className="mt-10 text-2xl font-bold text-gold-400">+{session.points} points</div>
        <div className="mt-4 text-slate-400">
          {phase === "open" ? <>Check-in closes in <span className="font-semibold text-white"><Countdown to={session.checkin_closes_at} compact /></span></>
            : phase === "upcoming" ? <>Check-in opens in <span className="font-semibold text-white"><Countdown to={session.checkin_opens_at} compact /></span></>
            : "Check-in is closed"}
        </div>
      </div>
    </div>
  );
}
