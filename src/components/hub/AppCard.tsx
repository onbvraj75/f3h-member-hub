import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import { AppIcon } from "@/components/ui/AppIcon";
import type { HubApp } from "@/lib/types";

const CAT_TONE: Record<string, string> = {
  "AI Tool": "bg-violet-50 text-violet-700",
  Calculator: "bg-sky-50 text-sky-700",
  Course: "bg-emerald-50 text-emerald-700",
  Download: "bg-amber-50 text-amber-700",
  Community: "bg-rose-50 text-rose-700",
};

export function AppCard({ app }: { app: HubApp }) {
  const live = app.status === "live" && app.url;
  return (
    <div className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-start justify-between">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-gold-400 shadow-md shadow-navy-900/20">
          <AppIcon name={app.icon} />
        </div>
        <span className={`pill ${CAT_TONE[app.category] ?? "bg-slate-100 text-slate-600"}`}>{app.category}</span>
      </div>
      <h3 className="mt-4 font-semibold text-navy-900">{app.name}</h3>
      <p className="mt-1 flex-1 text-sm text-slate-500">{app.description}</p>
      <div className="mt-5">
        {!live ? (
          <span className="pill bg-slate-100 text-slate-500">
            <Clock size={12} /> Coming soon
          </span>
        ) : app.open_mode === "embed" ? (
          <Link href={`/apps/${app.id}`} className="btn-primary w-full">
            Open <ArrowUpRight size={16} />
          </Link>
        ) : (
          <a href={app.url} target="_blank" rel="noopener noreferrer" className="btn-primary w-full">
            Open <ArrowUpRight size={16} />
          </a>
        )}
      </div>
    </div>
  );
}
