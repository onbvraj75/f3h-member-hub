import { createClient } from "@/lib/supabase/server";
import { SESSION_SELECT, type Session } from "@/lib/types";
import { PageHeader } from "@/components/ui/PageHeader";
import { SessionsAdmin } from "@/components/admin/SessionsAdmin";

export default async function AdminSessionsPage() {
  const supabase = await createClient();
  const { data } = await supabase.from("sessions").select(`${SESSION_SELECT},attendance(count)`).order("starts_at", { ascending: false }).limit(60);
  const rows = ((data ?? []) as unknown as (Session & { attendance: { count: number }[] })[]).map((s) => ({ ...s, checkins: s.attendance?.[0]?.count ?? 0 }));
  return (
    <div>
      <PageHeader title="Meetings" subtitle="Create meetings, show the check-in code during the call, and fix attendance." />
      <SessionsAdmin sessions={rows} />
    </div>
  );
}
