"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Eye, EyeOff, Maximize2, RefreshCw, Trash2, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/Avatar";
import { SESSION_LABEL, sessionPhase } from "@/lib/hub";
import { formatDateTime, formatTime } from "@/lib/time";
import type { Session } from "@/lib/types";

export interface Checkin {
  attendance_id: string;
  member_id: string;
  full_name: string;
  email: string;
  checked_in_at: string;
  method: "code" | "admin";
  points_awarded: number;
}

export function SessionDetail({ session, code, checkins, members }: { session: Session; code: string; checkins: Checkin[]; members: { id: string; full_name: string; email: string }[] }) {
  const router = useRouter();
  const [shown, setShown] = useState(false);
  const [current, setCurrent] = useState(code);
  const [pick, setPick] = useState("");
  const [filter, setFilter] = useState("");
  const present = useMemo(() => new Set(checkins.map((c) => c.member_id)), [checkins]);
  const candidates = members.filter((m) => !present.has(m.id) && (m.full_name + m.email).toLowerCase().includes(filter.toLowerCase()));
  const phase = sessionPhase(session);

  async function regenerate() {
    if (!window.confirm("Make a new code? The old code stops working immediately.")) return;
    const { data, error } = await createClient().rpc("regenerate_session_code", { p_session_id: session.id });
    if (error) return toast.error(error.message);
    setCurrent(data as string);
    setShown(true);
    toast.success("New code generated");
  }

  async function add() {
    if (!pick) return;
    const { error } = await createClient().rpc("admin_mark_attendance", { p_session_id: session.id, p_member_id: pick });
    if (error) return toast.error(error.message);
    toast.success("Marked present");
    setPick("");
    router.refresh();
  }

  async function removeCheckin(c: Checkin) {
    if (!window.confirm(`Remove ${c.full_name}'s check-in? They lose ${c.points_awarded} points.`)) return;
    const { error } = await createClient().from("attendance").delete().eq("id", c.attendance_id);
    if (error) return toast.error(error.message);
    toast.success("Check-in removed");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl bg-navy-900 p-6 text-white lg:col-span-2">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold-500/20 blur-3xl" />
          <div className="relative">
            <div className="text-sm text-slate-300">{SESSION_LABEL[session.session_type]} · {formatDateTime(session.starts_at)} IST · +{session.points} pts</div>
            <div className="mt-6 text-xs font-semibold uppercase tracking-widest text-slate-400">Check-in code</div>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <div className="font-mono text-5xl font-black tracking-[0.3em] text-gold-300">{shown ? current : "••••••"}</div>
              <div className="flex gap-2">
                <button onClick={() => setShown((v) => !v)} className="btn border border-white/20 bg-white/10 text-white hover:bg-white/20">{shown ? <EyeOff size={16} /> : <Eye size={16} />}{shown ? "Hide" : "Reveal"}</button>
                <button onClick={regenerate} className="btn border border-white/20 bg-white/10 text-white hover:bg-white/20"><RefreshCw size={16} /> New code</button>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-300">
              Window: {formatTime(session.checkin_opens_at)} to {formatTime(session.checkin_closes_at)} IST ·{" "}
              <span className="font-semibold text-white">{phase === "open" ? "open now" : phase === "upcoming" ? "not open yet" : "closed"}</span>
            </p>
            <Link href={`/present/${session.id}`} target="_blank" className="btn-gold mt-6"><Maximize2 size={16} /> Open presenter view</Link>
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Checked in</div>
          <div className="mt-2 text-5xl font-black text-navy-900">{checkins.length}</div>
          <div className="text-sm text-slate-500">of {members.length} active members</div>
          <div className="mt-6 border-t border-slate-100 pt-5">
            <label className="label">Add a member by hand</label>
            <input className="input mb-2" placeholder="Search name or email" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <select className="input" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Select member…</option>
              {candidates.slice(0, 200).map((m) => <option key={m.id} value={m.id}>{m.full_name} ({m.email})</option>)}
            </select>
            <button onClick={add} disabled={!pick} className="btn-primary mt-3 w-full"><UserPlus size={16} /> Mark present</button>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4 font-semibold text-navy-900">Who checked in</div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50"><tr><th className="th">Member</th><th className="th">Time</th><th className="th">How</th><th className="th text-right">Points</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {checkins.length === 0 && <tr><td colSpan={5} className="td py-10 text-center text-slate-500">Nobody has checked in yet.</td></tr>}
              {checkins.map((c) => (
                <tr key={c.attendance_id}>
                  <td className="td"><div className="flex items-center gap-3"><Avatar name={c.full_name} size="sm" /><div><div className="font-medium text-navy-900">{c.full_name}</div><div className="text-xs text-slate-500">{c.email}</div></div></div></td>
                  <td className="td">{formatTime(c.checked_in_at)}</td>
                  <td className="td"><span className={c.method === "admin" ? "pill bg-amber-50 text-amber-700" : "pill bg-emerald-50 text-emerald-700"}>{c.method === "admin" ? "Added by admin" : "Code"}</span></td>
                  <td className="td text-right font-semibold text-gold-700">+{c.points_awarded}</td>
                  <td className="td text-right"><button onClick={() => removeCheckin(c)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Remove"><Trash2 size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
