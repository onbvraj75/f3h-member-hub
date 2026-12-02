import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { MembersAdmin } from "@/components/admin/MembersAdmin";
import type { Member } from "@/lib/types";

export default async function AdminMembersPage() {
  const supabase = await createClient();
  const [{ data }, { data: pts }] = await Promise.all([
    supabase.from("members").select("*").order("full_name"),
    supabase.from("attendance").select("member_id,points_awarded"),
  ]);
  const totals = new Map<string, { p: number; n: number }>();
  for (const a of pts ?? []) {
    const t = totals.get(a.member_id) ?? { p: 0, n: 0 };
    totals.set(a.member_id, { p: t.p + a.points_awarded, n: t.n + 1 });
  }
  const rows = ((data ?? []) as Member[]).map((m) => ({ ...m, total_points: totals.get(m.id)?.p ?? 0, attended: totals.get(m.id)?.n ?? 0 }));
  return (
    <div>
      <PageHeader title="Members" subtitle="Only emails on this list can sign in. Import your member list as a CSV, or add people one by one." />
      <MembersAdmin members={rows} />
    </div>
  );
}
