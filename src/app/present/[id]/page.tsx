import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/viewer";
import { SESSION_SELECT, type Session } from "@/lib/types";
import { Presenter } from "@/components/admin/Presenter";

export const dynamic = "force-dynamic";

export default async function PresentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: session } = await supabase.from("sessions").select(SESSION_SELECT).eq("id", id).maybeSingle<Session>();
  if (!session) notFound();
  const { data: code } = await supabase.rpc("admin_session_code", { p_session_id: id });
  return <Presenter session={session} code={(code as string) ?? ""} />;
}
