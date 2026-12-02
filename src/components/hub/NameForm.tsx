"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function NameForm({ current, compact = false }: { current: string; compact?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient().rpc("update_my_name", { p_name: name });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Name saved. This is how you'll appear on the leaderboard.");
    router.refresh();
  }
  return (
    <form onSubmit={save} className={compact ? "flex w-full max-w-md gap-2" : "mt-4 flex gap-2"}>
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Your full name" aria-label="Display name" />
      <button className="btn-primary shrink-0" disabled={busy || name.trim() === current}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Save
      </button>
    </form>
  );
}
