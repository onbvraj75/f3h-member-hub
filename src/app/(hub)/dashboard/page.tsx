import { Flame, Medal, Percent, Sparkles, Target, Trophy } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { fetchActiveSessions, fetchApps, fetchStats, fetchWeekBoards } from "@/lib/queries";
import { attendanceRate, badgesFor, featuredSession, firstName, needsName } from "@/lib/hub";
import { PLAN_YEAR, REVIEW_YEAR } from "@/lib/planner/config";
import { NameForm } from "@/components/hub/NameForm";
import { StatCard } from "@/components/ui/StatCard";
import { BadgeChip } from "@/components/ui/BadgeChip";
import { NextMeetingCard } from "@/components/hub/NextMeetingCard";
import { MiniLeaderboard } from "@/components/hub/MiniLeaderboard";
import { AppCard } from "@/components/hub/AppCard";

export default async function DashboardPage() {
  const viewer = await getViewer();
  const supabase = await createClient();
  const meId = viewer.member?.id;
  const [boards, stats, sessions, apps] = await Promise.all([
    fetchWeekBoards(supabase),
    fetchStats(supabase),
    fetchActiveSessions(supabase),
    fetchApps(supabase),
  ]);
  const mine = stats.find((s) => s.member_id === meId);
  const meWeek = boards.thisWeek.find((r) => r.member_id === meId);
  const meAll = boards.allTime.find((r) => r.member_id === meId);
  const featured = featuredSession(sessions);
  let attendedFeatured = false;
  if (featured && meId) {
    const { data } = await supabase.from("attendance").select("id").eq("session_id", featured.id).eq("member_id", meId).maybeSingle();
    attendedFeatured = !!data;
  }
  const badges = badgesFor(mine);
  const weekRank = meWeek && meWeek.points > 0 ? meWeek.rank : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-gold-700">Welcome back</p>
          <h1 className="text-3xl font-bold tracking-tight text-navy-900">Namaste, {firstName(viewer.displayName)}</h1>
        </div>
        {badges.length > 0 && (
          <div className="flex flex-wrap gap-2">{badges.map((b) => <BadgeChip key={b.key} badge={b} />)}</div>
        )}
      </div>

      {viewer.member && needsName(viewer.member.full_name, viewer.member.email) && (
        <div className="card flex flex-col gap-3 border-gold-300 bg-gold-50 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="font-semibold text-navy-900">How should your name appear on the leaderboard?</div>
            <div className="text-sm text-slate-600">We only have your email, so we guessed. Set your real name once.</div>
          </div>
          <NameForm current={viewer.member.full_name} compact />
        </div>
      )}

      <NextMeetingCard session={featured} attended={attendedFeatured} />

      <Link href="/planner" className="card flex items-center gap-4 p-5 transition hover:border-gold-400">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-500 text-navy-950"><Target size={22} /></span>
        <span className="flex-1">
          <span className="block font-semibold text-navy-900">{PLAN_YEAR} planner</span>
          <span className="block text-sm text-slate-500">Look back at {REVIEW_YEAR}, set your goal, and get your {PLAN_YEAR} on one page.</span>
        </span>
        <span className="hidden text-sm font-medium text-gold-700 sm:block">Open →</span>
      </Link>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="This week" value={meWeek?.points ?? 0} hint="points earned" icon={Sparkles} accent />
        <StatCard label="Weekly rank" value={weekRank} prefix={weekRank ? "#" : ""} hint={weekRank ? `of ${boards.thisWeek.length} members` : "Check in to get ranked"} icon={Trophy} />
        <StatCard label="All-time" value={meAll?.points ?? 0} hint={meAll && meAll.points > 0 ? `Rank #${meAll.rank} overall` : "points"} icon={Medal} />
        <StatCard label="Attendance" value={attendanceRate(mine)} suffix="%" hint={`${mine?.attended ?? 0} of ${mine?.total_sessions ?? 0} meetings`} icon={Percent} />
        <StatCard label="Streak" value={mine?.current_streak ?? 0} hint={`Best: ${mine?.best_streak ?? 0} in a row`} icon={Flame} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <MiniLeaderboard rows={boards.thisWeek} meId={meId} />
        </div>
        <div className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-navy-900">Your apps</h3>
              <p className="text-sm text-slate-500">Tools included with your F3H membership</p>
            </div>
            <Link href="/apps" className="text-sm font-medium text-gold-700 hover:text-gold-600">View all →</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {apps.slice(0, 4).map((a) => <AppCard key={a.id} app={a} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
