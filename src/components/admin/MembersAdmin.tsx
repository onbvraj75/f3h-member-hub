"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, FileUp, Loader2, Pencil, Plus, Search, Trophy, UserCheck, UserX, X } from "lucide-react";
import clsx from "clsx";
import { createClient } from "@/lib/supabase/client";
import { parseMemberCsv, toCsv, type ImportRow } from "@/lib/csv";
import { formatDate } from "@/lib/time";
import { Avatar } from "@/components/ui/Avatar";
import type { Member } from "@/lib/types";

type Row = Member & { total_points: number; attended: number };

export function MembersAdmin({ members }: { members: Row[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Partial<Member> | null>(null);
  const [preview, setPreview] = useState<ImportRow[] | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const list = useMemo(
    () => members.filter((m) => (showInactive || m.is_active) && `${m.full_name} ${m.email} ${m.phone ?? ""}`.toLowerCase().includes(q.toLowerCase())),
    [members, q, showInactive],
  );

  async function save(m: Partial<Member>) {
    const supabase = createClient();
    const payload = { full_name: m.full_name?.trim(), email: m.email?.trim().toLowerCase(), phone: m.phone?.trim() || null };
    const { error } = m.id ? await supabase.from("members").update(payload).eq("id", m.id) : await supabase.from("members").insert(payload);
    if (error) return toast.error(error.code === "23505" ? "A member with this email already exists." : error.message);
    toast.success(m.id ? "Member updated" : "Member added");
    setEditing(null);
    router.refresh();
  }

  async function toggleActive(m: Member) {
    const { error } = await createClient().from("members").update({ is_active: !m.is_active }).eq("id", m.id);
    if (error) return toast.error(error.message);
    toast.success(m.is_active ? `${m.full_name} deactivated. They can no longer sign in or appear on the board.` : `${m.full_name} reactivated`);
    router.refresh();
  }

  async function toggleBoard(m: Member) {
    const { error } = await createClient().from("members").update({ on_leaderboard: !m.on_leaderboard }).eq("id", m.id);
    if (error) return toast.error(error.message);
    toast.success(m.on_leaderboard ? `${m.full_name} is hidden from the leaderboard.` : `${m.full_name} is back on the leaderboard.`);
    router.refresh();
  }

  async function onFile(f: File) {
    const text = await f.text();
    setPreview(parseMemberCsv(text, new Set(members.map((m) => m.email))));
  }

  async function runImport() {
    if (!preview) return;
    const good = preview.filter((r) => r.status === "new" || r.status === "update");
    setImporting(true);
    const supabase = createClient();
    let done = 0;
    for (let i = 0; i < good.length; i += 200) {
      const chunk = good.slice(i, i + 200).map((r) => ({ full_name: r.full_name, email: r.email, phone: r.phone || null, is_active: true }));
      const { error } = await supabase.from("members").upsert(chunk, { onConflict: "email" });
      if (error) {
        setImporting(false);
        return toast.error(`Import stopped after ${done} rows: ${error.message}`);
      }
      done += chunk.length;
    }
    setImporting(false);
    const added = good.filter((r) => r.status === "new").length;
    toast.success(`Import complete: ${added} added, ${good.length - added} updated, ${preview.length - good.length} skipped.`);
    setPreview(null);
    router.refresh();
  }

  function exportCsv() {
    const csv = toCsv(members.map((m) => ({ full_name: m.full_name, email: m.email, phone: m.phone ?? "", active: m.is_active, joined: formatDate(m.joined_at), signed_in: !!m.user_id, meetings_attended: m.attended, total_points: m.total_points })));
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `f3h-members-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="mr-2 flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Show inactive</label>
          <button className="btn-ghost" onClick={exportCsv}><Download size={16} /> Export CSV</button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}><FileUp size={16} /> Import CSV</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
          <button className="btn-primary" onClick={() => setEditing({ full_name: "", email: "", phone: "" })}><Plus size={16} /> Add member</button>
        </div>
      </div>

      {preview && (
        <div className="card overflow-hidden ring-2 ring-gold-300">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <div className="font-semibold text-navy-900">Import preview</div>
              <div className="text-sm text-slate-500">
                {(["new", "update", "duplicate", "invalid"] as const).map((s) => `${preview.filter((r) => r.status === s).length} ${s}`).join(" · ")}
              </div>
            </div>
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={() => setPreview(null)}>Cancel</button>
              <button className="btn-gold" onClick={runImport} disabled={importing || !preview.some((r) => r.status === "new" || r.status === "update")}>
                {importing && <Loader2 size={16} className="animate-spin" />} Import {preview.filter((r) => r.status === "new" || r.status === "update").length} members
              </button>
            </div>
          </div>
          <div className="max-h-80 overflow-auto">
            <table className="w-full">
              <thead className="sticky top-0 bg-slate-50"><tr><th className="th">Name</th><th className="th">Email</th><th className="th">Phone</th><th className="th">Result</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {preview.map((r, i) => (
                  <tr key={i} className={clsx((r.status === "invalid" || r.status === "duplicate") && "bg-rose-50/50")}>
                    <td className="td">{r.full_name || "-"}</td><td className="td">{r.email || "-"}</td><td className="td">{r.phone || "-"}</td>
                    <td className="td"><span className={clsx("pill", { new: "bg-emerald-50 text-emerald-700", update: "bg-sky-50 text-sky-700", duplicate: "bg-amber-50 text-amber-700", invalid: "bg-rose-50 text-rose-700" }[r.status])}>{r.status}{r.reason ? `: ${r.reason}` : ""}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 bg-slate-50 px-5 py-2 text-xs text-slate-500">Columns: email (required), name and phone (optional). Without a name, one is guessed from the email and members can fix it themselves. Existing emails are updated; nobody is deleted.</div>
        </div>
      )}

      {editing && (
        <form className="card grid gap-4 p-5 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); save(editing); }}>
          <div><label className="label">Full name</label><input className="input" required value={editing.full_name ?? ""} onChange={(e) => setEditing({ ...editing, full_name: e.target.value })} /></div>
          <div><label className="label">Email</label><input className="input" type="email" required value={editing.email ?? ""} onChange={(e) => setEditing({ ...editing, email: e.target.value })} /></div>
          <div><label className="label">Phone</label><input className="input" value={editing.phone ?? ""} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} /></div>
          <div className="flex items-end gap-2"><button className="btn-primary flex-1">{editing.id ? "Save" : "Add member"}</button><button type="button" className="btn-ghost px-3" onClick={() => setEditing(null)}><X size={16} /></button></div>
        </form>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50"><tr><th className="th">Member</th><th className="th">Phone</th><th className="th">Joined</th><th className="th text-center">Meetings</th><th className="th text-right">Points</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {list.length === 0 && <tr><td colSpan={6} className="td py-10 text-center text-slate-500">{members.length === 0 ? "No members yet. Import your member list as a CSV to get started." : "No members match your search."}</td></tr>}
              {list.map((m) => (
                <tr key={m.id} className={clsx(!m.is_active && "opacity-50")}>
                  <td className="td">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.full_name} size="sm" />
                      <div>
                        <div className="font-medium text-navy-900">{m.full_name} {!m.is_active && <span className="pill ml-1 bg-slate-100 text-slate-500">inactive</span>}{!m.on_leaderboard && <span className="pill ml-1 bg-navy-900/5 text-navy-800">not ranked</span>}</div>
                        <div className="text-xs text-slate-500">{m.email}{m.user_id ? "" : " · never signed in"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="td">{m.phone || "-"}</td>
                  <td className="td whitespace-nowrap">{formatDate(m.joined_at)}</td>
                  <td className="td text-center">{m.attended}</td>
                  <td className="td text-right font-semibold text-navy-900">{m.total_points.toLocaleString("en-IN")}</td>
                  <td className="td whitespace-nowrap text-right">
                    <button onClick={() => setEditing(m)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy-900" title="Edit"><Pencil size={16} /></button>
                    <button onClick={() => toggleBoard(m)} className={clsx("rounded-lg p-2 hover:bg-slate-100", m.on_leaderboard ? "text-gold-600" : "text-slate-300")} title={m.on_leaderboard ? "Hide from leaderboard" : "Show on leaderboard"}><Trophy size={16} /></button>
                    <button onClick={() => toggleActive(m)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy-900" title={m.is_active ? "Deactivate" : "Reactivate"}>{m.is_active ? <UserX size={16} /> : <UserCheck size={16} />}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 bg-slate-50 px-5 py-2 text-xs text-slate-500">{members.filter((m) => m.is_active).length} active · {members.filter((m) => !m.is_active).length} inactive</div>
      </div>
    </div>
  );
}
