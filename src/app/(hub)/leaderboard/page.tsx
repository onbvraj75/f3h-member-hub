import { createClient } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";
import { fetchStats } from "@/lib/queries";
import { Leaderboard } from "@/components/hub/Leaderboard";
import { PageHeader } from "@/components/ui/PageHeader";
import { ReturnsBoard } from "@/components/journal/ReturnsBoard";

export default async function LeaderboardPage() {
  const viewer = await getViewer();
  const stats = await fetchStats(await createClient());
  return (
    <div>
      <PageHeader title="Leaderboard" subtitle="Weeks run Monday to Sunday (IST). Saturday meetings are worth 250 points, Monday meetings 150. Hosts can be left off the board." />
      <Leaderboard meId={viewer.member?.id} stats={stats} />
      <ReturnsBoard meId={viewer.member?.id} />
    </div>
  );
}
