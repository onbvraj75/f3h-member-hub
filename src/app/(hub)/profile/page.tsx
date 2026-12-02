import { Mail, Phone, CalendarDays, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { fetchLeaderboard, fetchStats } from "@/lib/queries";
import { attendanceRate, badgesFor } from "@/lib/hub";
import { formatDate } from "@/lib/time";
import { Avatar } from "@/components/ui/Avatar";
import { BadgeChip } from "@/components/ui/BadgeChip";
import { PageHeader } from "@/components/ui/PageHeader";
import { NameForm } from "@/components/hub/NameForm";

const ALL_BADGES = [
  { label: "Perfect Week", hint: "Attend both the Saturday and Monday meeting in one week." },
  { label: "Streak 4 / 8 / 12", hint: "Attend 4, 8 or 12 meetings in a row." },
  { label: "Early Bird", hint: "Check in before a meeting starts." },
];

export default async function ProfilePage() {
  const viewer = await getViewer();
  const supabase = await createClient();
  const [stats, allTime] = await Promise.all([fetchStats(supabase), fetchLeaderboard(supabase, null, null)]);
  const m = viewer.member;
  const mine = stats.find((s) => s.member_id === m?.id);
  const rank = allTime.find((r) => r.member_id === m?.id);
  const badges = badgesFor(mine);

  return (
    <div>
      <PageHeader title="Profile" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 text-center">
          <Avatar name={viewer.displayName} size="xl" className="mx-auto" />
          <h2 className="mt-4 text-xl font-bold text-navy-900">{viewer.displayName}</h2>
          <div className="mt-2 flex justify-center gap-2">
            <span className="pill bg-navy-900 text-white">Member</span>
            {viewer.isAdmin && <span className="pill bg-gold-500 text-navy-950"><ShieldCheck size={12} /> Admin</span>}
          </div>
          <dl className="mt-6 space-y-3 text-left text-sm">
            <div className="flex items-center gap-3 text-slate-600"><Mail size={16} className="text-slate-400" />{viewer.email}</div>
            {m?.phone && <div className="flex items-center gap-3 text-slate-600"><Phone size={16} className="text-slate-400" />{m.phone}</div>}
            {m && <div className="flex items-center gap-3 text-slate-600"><CalendarDays size={16} className="text-slate-400" />Member since {formatDate(m.joined_at)}</div>}
          </dl>
          {m && (
            <div className="mt-6 border-t border-slate-100 pt-5 text-left">
              <label className="label">Display name</label>
              <NameForm current={m.full_name} />
            </div>
          )}
          <p className="mt-4 text-xs text-slate-400">To change your email or phone, contact the F3H admin.</p>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["All-time points", (mine?.total_points ?? 0).toLocaleString("en-IN")],
              ["Overall rank", rank && rank.points > 0 ? `#${rank.rank}` : "-"],
              ["Attendance", `${attendanceRate(mine)}%`],
              ["Best streak", String(mine?.best_streak ?? 0)],
            ].map(([l, v]) => (
              <div key={l} className="card p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{l}</div>
                <div className="mt-2 text-2xl font-bold text-navy-900">{v}</div>
              </div>
            ))}
          </div>
          <div className="card p-6">
            <h3 className="font-semibold text-navy-900">Badges</h3>
            {badges.length ? (
              <div className="mt-4 flex flex-wrap gap-2">{badges.map((b) => <BadgeChip key={b.key} badge={b} />)}</div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No badges yet. Here's how to earn them:</p>
            )}
            <ul className="mt-5 grid gap-3 sm:grid-cols-3">
              {ALL_BADGES.map((b) => (
                <li key={b.label} className="rounded-xl bg-slate-50 p-4">
                  <div className="text-sm font-semibold text-navy-900">{b.label}</div>
                  <div className="mt-1 text-xs text-slate-500">{b.hint}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
