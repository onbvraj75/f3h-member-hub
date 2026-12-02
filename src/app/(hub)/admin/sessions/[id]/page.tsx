import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SESSION_SELECT, type Session } from "@/lib/types";
import { PageHeader } from "@/components/ui/PageHeader";
import { SessionDetail, type Checkin } from "@/components/admin/SessionDetail";

export default async function AdminSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: session } = await supabase.from("sessions").select(SESSION_SELECT).eq("id", id).maybeSingle<Session>();
  if (!session) notFound();
  const [{ data: code }, { data: checkins }, { data: members }] = await Promise.all([
    supabase.rpc("admin_session_code", { p_session_id: id }),
    supabase.rpc("session_checkins", { p_session_id: id }),
    supabase.from("members").select("id,full_name,email").eq("is_active", true).order("full_name"),
  ]);
  return (
    <div>
      <Link href="/admin/sessions" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"><ArrowLeft size={14} /> All meetings</Link>
      <PageHeader title={session.title} />
      <SessionDetail session={session} code={(code as string) ?? ""} checkins={(checkins ?? []) as Checkin[]} members={members ?? []} />
    </div>
  );
}
