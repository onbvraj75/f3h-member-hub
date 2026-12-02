"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { AppIcon, APP_ICONS } from "@/components/ui/AppIcon";
import type { AppCategory, HubApp } from "@/lib/types";

const CATEGORIES: AppCategory[] = ["AI Tool", "Calculator", "Course", "Download", "Community"];
const EMPTY: Partial<HubApp> = { name: "", description: "", category: "AI Tool", icon: "Sparkles", url: "", open_mode: "new_tab", status: "live", is_active: true };

export function AppsAdmin({ apps }: { apps: HubApp[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<HubApp> | null>(null);
  const supabase = createClient();

  async function save(a: Partial<HubApp>) {
    if (a.status === "live" && !a.url) return toast.error("A live app needs a URL.");
    const payload = { name: a.name, description: a.description, category: a.category, icon: a.icon || "AppWindow", url: a.url ?? "", open_mode: a.open_mode, status: a.status, is_active: a.is_active };
    const { error } = a.id
      ? await supabase.from("apps").update(payload).eq("id", a.id)
      : await supabase.from("apps").insert({ ...payload, sort_order: (apps.at(-1)?.sort_order ?? 0) + 1 });
    if (error) return toast.error(error.message);
    toast.success("Saved");
    setEditing(null);
    router.refresh();
  }

  async function move(i: number, dir: -1 | 1) {
    const a = apps[i], b = apps[i + dir];
    if (!a || !b) return;
    await Promise.all([
      supabase.from("apps").update({ sort_order: b.sort_order }).eq("id", a.id),
      supabase.from("apps").update({ sort_order: a.sort_order }).eq("id", b.id),
    ]);
    router.refresh();
  }

  async function remove(a: HubApp) {
    if (!window.confirm(`Remove ${a.name} from the hub?`)) return;
    const { error } = await supabase.from("apps").delete().eq("id", a.id);
    if (error) return toast.error(error.message);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end"><button className="btn-primary" onClick={() => setEditing({ ...EMPTY })}><Plus size={16} /> Add app</button></div>

      {editing && (
        <form className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => { e.preventDefault(); save(editing); }}>
          <div><label className="label">Name</label><input className="input" required value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
          <div className="lg:col-span-2"><label className="label">Description</label><input className="input" value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
          <div><label className="label">Category</label><select className="input" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as AppCategory })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="lg:col-span-2"><label className="label">URL</label><input className="input" type="url" placeholder="https://…" value={editing.url ?? ""} onChange={(e) => setEditing({ ...editing, url: e.target.value })} /></div>
          <div><label className="label">Icon</label><div className="flex items-center gap-2"><select className="input" value={editing.icon ?? "AppWindow"} onChange={(e) => setEditing({ ...editing, icon: e.target.value })}>{Object.keys(APP_ICONS).map((k) => <option key={k}>{k}</option>)}</select><AppIcon name={editing.icon ?? ""} className="shrink-0 text-navy-900" /></div></div>
          <div><label className="label">Opens</label><select className="input" value={editing.open_mode} onChange={(e) => setEditing({ ...editing, open_mode: e.target.value as HubApp["open_mode"] })}><option value="new_tab">In a new tab</option><option value="embed">Inside the hub</option></select></div>
          <div><label className="label">Status</label><select className="input" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as HubApp["status"] })}><option value="live">Live</option><option value="coming_soon">Coming soon</option></select></div>
          <div className="flex items-end"><label className="flex items-center gap-2 pb-2.5 text-sm text-slate-600"><input type="checkbox" checked={!!editing.is_active} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} /> Visible to members</label></div>
          <div className="flex items-end justify-end gap-2 lg:col-span-2"><button type="button" className="btn-ghost" onClick={() => setEditing(null)}><X size={16} /> Cancel</button><button className="btn-primary">Save app</button></div>
          <p className="text-xs text-slate-500 lg:col-span-4">&quot;Inside the hub&quot; shows the app in a frame under the hub header. Some sites block framing; if an app shows blank, switch it to &quot;In a new tab&quot;.</p>
        </form>
      )}

      <div className="card divide-y divide-slate-100">
        {apps.map((a, i) => (
          <div key={a.id} className={clsx("flex items-center gap-4 px-5 py-4", !a.is_active && "opacity-50")}>
            <div className="flex flex-col">
              <button onClick={() => move(i, -1)} disabled={i === 0} className="text-slate-300 hover:text-navy-900 disabled:opacity-30"><ArrowUp size={14} /></button>
              <button onClick={() => move(i, 1)} disabled={i === apps.length - 1} className="text-slate-300 hover:text-navy-900 disabled:opacity-30"><ArrowDown size={14} /></button>
            </div>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-navy-900 text-gold-400"><AppIcon name={a.icon} size={18} /></div>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-navy-900">{a.name}</div>
              <div className="truncate text-xs text-slate-500">{a.category} · {a.url || "no URL yet"}</div>
            </div>
            <span className={clsx("pill", a.status === "live" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>{a.status === "live" ? "Live" : "Coming soon"}</span>
            {!a.is_active && <span className="pill bg-slate-100 text-slate-500">Hidden</span>}
            <button onClick={() => setEditing(a)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy-900"><Pencil size={16} /></button>
            <button onClick={() => remove(a)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16} /></button>
          </div>
        ))}
        {apps.length === 0 && <p className="px-5 py-10 text-center text-sm text-slate-500">No apps yet.</p>}
      </div>
    </div>
  );
}
