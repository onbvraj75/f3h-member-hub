import { CalendarCheck2, Flame, Percent, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { fetchActiveSessions, fetchStats } from "@/lib/queries";
import { attendanceRate, featuredSession, SESSION_LABEL } from "@/lib/hub";
import { formatDateTime, formatTime } from "@/lib/time";
import { CheckInCard } from "@/components/hub/CheckInCard";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import type { AttendanceRow } from "@/lib/types";

export default async function AttendancePage() {
  const viewer = await getViewer();
  const supabase = await createClient();
  const meId = viewer.member?.id;
  const [sessions, stats, history] = await Promise.all([
    fetchActiveSessions(supabase),
    fetchStats(supabase),
    meId
      ? supabase
          .from("attendance")
          .select("id,session_id,checked_in_at,method,points_awarded,sessions(title,session_type,starts_at)")
          .eq("member_id", meId)
          .order("checked_in_at", { ascending: false })
          .limit(50)
          .then((r) => (r.data ?? []) as unknown as AttendanceRow[])
      : Promise.resolve([] as AttendanceRow[]),
  ]);
  const featured = featuredSession(sessions);
  const attended = !!featured && history.some((h) => h.session_id === featured.id);
  const mine = stats.find((s) => s.member_id === meId);
  const upcoming = sessions.filter((s) => s.id !== featured?.id);

  return (
    <div className="space-y-8">
      <PageHeader title="Attendance" subtitle="Check in during each meeting with the code your host shares, and earn points." />
      <CheckInCard session={featured} attended={attended} canCheckIn={!!meId} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Meetings attended" value={mine?.attended ?? 0} icon={CalendarCheck2} />
        <StatCard label="Attendance rate" value={attendanceRate(mine)} suffix="%" icon={Percent} />
        <StatCard label="Current streak" value={mine?.current_streak ?? 0} hint={`Best: ${mine?.best_streak ?? 0}`} icon={Flame} />
        <StatCard label="Points earned" value={mine?.total_points ?? 0} icon={Sparkles} accent />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-100 px-5 py-4 font-semibold text-navy-900">My attendance history</div>
          {history.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-slate-500">No check-ins yet. Your first meeting is waiting!</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr><th className="th">Meeting</th><th className="th">Date</th><th className="th">Checked in</th><th className="th text-right">Points</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td className="td">
                        <div className="font-medium text-navy-900">{h.sessions?.title ?? "Meeting"}</div>
                        <div className="text-xs text-slate-500">{h.sessions ? SESSION_LABEL[h.sessions.session_type] : ""}{h.method === "admin" && " · added by admin"}</div>
                      </td>
                      <td className="td whitespace-nowrap">{h.sessions ? formatDateTime(h.sessions.starts_at) : "-"}</td>
                      <td className="td whitespace-nowrap">{formatTime(h.checked_in_at)}</td>
                      <td className="td text-right font-bold text-gold-700">+{h.points_awarded}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="card p-5">
          <h3 className="font-semibold text-navy-900">Coming up</h3>
          {upcoming.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Nothing else scheduled yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {upcoming.map((s) => (
                <li key={s.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                  <div>
                    <div className="text-sm font-medium text-navy-900">{s.title}</div>
                    <div className="text-xs text-slate-500">{formatDateTime(s.starts_at)}</div>
                  </div>
                  <span className="pill bg-gold-100 text-gold-700">+{s.points}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
            <strong className="text-navy-900">How check-in works:</strong> during each meeting the host shows a 6-character code. Enter it here between 10 minutes before the start and 30 minutes after.
          </div>
        </div>
      </div>
    </div>
  );
}
