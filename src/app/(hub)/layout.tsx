import { getViewer } from "@/lib/viewer";
import { createClient } from "@/lib/supabase/server";
import { Sidebar, MobileNav } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { addDays, weekStartIST } from "@/lib/time";
import type { LeaderRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  const supabase = await createClient();
  const ws = weekStartIST();
  let weekPoints = 0;
  if (viewer.member) {
    const { data } = await supabase.rpc("leaderboard", { p_from: ws.toISOString(), p_to: addDays(ws, 7).toISOString() });
    weekPoints = ((data ?? []) as LeaderRow[]).find((r) => r.member_id === viewer.member!.id)?.points ?? 0;
  }

  return (
    <div className="min-h-screen">
      <Sidebar isAdmin={viewer.isAdmin} />
      <div className="lg:pl-64">
        <Topbar name={viewer.displayName} weekPoints={weekPoints} />
        {!viewer.member && (
          <div className="mx-4 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:mx-8">
            {viewer.isAdmin
              ? "You're signed in as an admin without a member record, so you won't appear on the leaderboard. Add your email on the Members page to join in."
              : "Your account isn't linked to an active member record. Please contact the F3H admin."}
          </div>
        )}
        <main className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:px-8 lg:pb-12">{children}</main>
      </div>
      <MobileNav isAdmin={viewer.isAdmin} />
    </div>
  );
}
