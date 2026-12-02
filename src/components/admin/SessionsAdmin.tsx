"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarPlus, ChevronRight, Loader2, Plus, Trash2 } from "lucide-react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { MEETING_DEFAULTS } from "@/lib/config";
import { POINTS, SESSION_LABEL, sessionPhase } from "@/lib/hub";
import { formatDateTime, fromISTInputValue, nextWeekdayAtIST, toISTInputValue } from "@/lib/time";
import type { Session, SessionType } from "@/lib/types";

type Row = Session & { checkins: number };
type NewSession = { title: string; session_type: SessionType; starts_at: Date; ends_at: Date; points: number };

export function SessionsAdmin({ sessions }: { sessions: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  async function create(p: NewSession) {
    const { error } = await createClient().from("sessions").insert({
      title: p.title,
      session_type: p.session_type,
      points: p.points,
      starts_at: p.starts_at.toISOString(),
      ends_at: p.ends_at.toISOString(),
    });
    if (error) throw error;
  }

  async function quick(kind: "saturday" | "monday") {
    setBusy(kind);
    const d = MEETING_DEFAULTS[kind];
    const start = nextWeekdayAtIST(d.weekday, d.hour, d.minute);
    const exists = sessions.some(
      (s) => s.session_type === kind && Math.abs(new Date(s.starts_at).getTime() - start.getTime()) < 12 * 3600_000,
    );
    if (exists) {
      setBusy(null);
      toast.info(`That ${kind === "saturday" ? "Saturday" : "Monday"} meeting already exists.`);
      return;
    }
    try {
      await create({
        title: d.title,
        session_type: kind,
        starts_at: start,
        ends_at: new Date(start.getTime() + d.durationMin * 60_000),
        points: POINTS[kind],
      });
      toast.success(`Created ${d.title} for ${formatDateTime(start)}`);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(null);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this meeting and all its check-ins? Points earned in it will be removed.")) return;
    const { error } = await createClient().from("sessions").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Meeting deleted");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <QuickButton onClick={() => quick("saturday")} busy={busy === "saturday"} disabled={!!busy} tone="gold" title="Create this Saturday's meeting" hint="250 points" />
        <QuickButton onClick={() => quick("monday")} busy={busy === "monday"} disabled={!!busy} tone="navy" title="Create next Monday's meeting" hint="150 points" />
        <button onClick={() => setShowForm((v) => !v)} className="card flex items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-navy-900"><Plus /></span>
          <span>
            <span className="block font-semibold text-navy-900">Custom meeting</span>
            <span className="text-xs text-slate-500">Any date, time and points</span>
          </span>
        </button>
      </div>

      {showForm && (
        <CustomForm
          onCreate={async (p) => {
            await create(p);
            toast.success("Meeting created");
            setShowForm(false);
            router.refresh();
          }}
        />
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className="th">Meeting</th>
                <th className="th">Starts (IST)</th>
                <th className="th">Status</th>
                <th className="th text-center">Check-ins</th>
                <th className="th text-right">Points</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="td py-10 text-center text-slate-500">No meetings yet. Create one above.</td>
                </tr>
              )}
              {sessions.map((s) => {
                const ph = sessionPhase(s);
                return (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="td">
                      <Link href={`/admin/sessions/${s.id}`} className="font-medium text-navy-900 hover:underline">{s.title}</Link>
                      <div className="text-xs text-slate-500">{SESSION_LABEL[s.session_type]}</div>
                    </td>
                    <td className="td whitespace-nowrap">{formatDateTime(s.starts_at)}</td>
                    <td className="td">
                      <span className={clsx("pill", ph === "open" ? "bg-emerald-50 text-emerald-700" : ph === "upcoming" ? "bg-sky-50 text-sky-700" : "bg-slate-100 text-slate-500")}>
                        {ph === "open" ? "Check-in open" : ph === "upcoming" ? "Upcoming" : "Closed"}
                      </span>
                    </td>
                    <td className="td text-center font-semibold">{s.checkins}</td>
                    <td className="td text-right font-semibold text-gold-700">{s.points}</td>
                    <td className="td whitespace-nowrap text-right">
                      <Link href={`/admin/sessions/${s.id}`} className="btn-ghost py-1.5">Manage <ChevronRight size={14} /></Link>
                      <button onClick={() => remove(s.id)} className="ml-1 rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function QuickButton({ onClick, busy, disabled, tone, title, hint }: { onClick: () => void; busy: boolean; disabled: boolean; tone: "gold" | "navy"; title: string; hint: string }) {
  return (
    <button onClick={onClick} disabled={disabled} className="card flex items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-60">
      <span className={clsx("grid h-11 w-11 place-items-center rounded-xl", tone === "gold" ? "bg-gold-500 text-navy-950" : "bg-navy-900 text-gold-400")}>
        {busy ? <Loader2 className="animate-spin" /> : <CalendarPlus />}
      </span>
      <span>
        <span className="block font-semibold text-navy-900">{title}</span>
        <span className="text-xs text-slate-500">{hint}</span>
      </span>
    </button>
  );
}

function CustomForm({ onCreate }: { onCreate: (p: NewSession) => Promise<void> }) {
  const [title, setTitle] = useState("Special Session");
  const [type, setType] = useState<SessionType>("special");
  const [start, setStart] = useState(() => toISTInputValue(nextWeekdayAtIST(6, MEETING_DEFAULTS.saturday.hour, 0)));
  const [duration, setDuration] = useState(60);
  const [points, setPoints] = useState<number>(POINTS.special);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const s = fromISTInputValue(start);
          await onCreate({ title, session_type: type, starts_at: s, ends_at: new Date(s.getTime() + duration * 60_000), points });
        } catch (err) {
          toast.error((err as Error).message);
        }
        setBusy(false);
      }}
    >
      <div className="lg:col-span-2">
        <label className="label">Title</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div>
        <label className="label">Type</label>
        <select
          className="input"
          value={type}
          onChange={(e) => {
            const t = e.target.value as SessionType;
            setType(t);
            setPoints(POINTS[t]);
          }}
        >
          <option value="saturday">Saturday (250)</option>
          <option value="monday">Monday (150)</option>
          <option value="special">Special</option>
        </select>
      </div>
      <div>
        <label className="label">Starts (IST)</label>
        <input type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} required />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Minutes</label>
          <input type="number" min={15} className="input" value={duration} onChange={(e) => setDuration(+e.target.value)} />
        </div>
        <div>
          <label className="label">Points</label>
          <input type="number" min={0} className="input" value={points} onChange={(e) => setPoints(+e.target.value)} />
        </div>
      </div>
      <div className="flex justify-end lg:col-span-5">
        <button className="btn-primary" disabled={busy}>
          {busy && <Loader2 className="animate-spin" size={16} />} Create meeting
        </button>
      </div>
    </form>
  );
}
