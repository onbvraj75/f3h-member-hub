import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AppIcon } from "@/components/ui/AppIcon";
import type { HubApp } from "@/lib/types";

export default async function EmbeddedAppPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("apps").select("*").eq("id", id).maybeSingle<HubApp>();
  if (!data || !data.url || data.status !== "live") notFound();

  return (
    <div className="-mx-4 -mt-6 flex h-[calc(100vh-4rem)] flex-col sm:-mx-8">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-8">
        <Link href="/apps" className="btn-ghost py-1.5"><ArrowLeft size={16} /> Back to Hub</Link>
        <div className="flex min-w-0 items-center gap-2 font-semibold text-navy-900">
          <AppIcon name={data.icon} size={18} className="text-gold-600" />
          <span className="truncate">{data.name}</span>
        </div>
        <a href={data.url} target="_blank" rel="noopener noreferrer" className="btn-ghost py-1.5"><ExternalLink size={16} /><span className="hidden sm:inline">Open in new tab</span></a>
      </div>
      <iframe src={data.url} title={data.name} className="w-full flex-1 border-0 bg-white" allow="clipboard-write; fullscreen" />
    </div>
  );
}
