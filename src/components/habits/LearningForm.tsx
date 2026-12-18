"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Lightbulb, Loader2, Share2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LEARNING_PROMPTS, POINTS } from "@/lib/habits/config";
import type { Learning } from "@/lib/habits/load";

type Props = { monday: string; editable: boolean; learning: Learning | null; lastNextStep: string | null };

export function LearningForm({ monday, editable, learning, lastNextStep }: Props) {
  const router = useRouter();
  const [learned, setLearned] = useState(learning?.learned ?? "");
  const [mistake, setMistake] = useState(learning?.mistake ?? "");
  const [nextStep, setNextStep] = useState(learning?.next_step ?? "");
  const [shared, setShared] = useState(learning?.shared ?? false);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!learned.trim()) return toast.error("Write your biggest learning first.");
    setBusy(true);
    const { error } = await createClient()
      .from("habit_learnings")
      .upsert({
        week_start: monday,
        learned: learned.trim(),
        mistake: mistake.trim() || null,
        next_step: nextStep.trim() || null,
        shared,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,week_start" });
    setBusy(false);
    if (error) return toast.error(error.message.includes("row-level security") ? "This week's learning can't be changed any more." : error.message);
    toast.success(learning ? "Learning updated." : `Learning saved. +${POINTS.learning} pts`);
    router.refresh();
  }

  return (
    <section id="learning" className="card scroll-mt-24 overflow-hidden">
      <div className="flex flex-col gap-1 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="flex items-center gap-2 font-bold text-navy-900"><Lightbulb size={18} className="text-gold-500" /> Weekly learning</h2>
        <p className="text-xs text-slate-500">{POINTS.learning} pts · best written on the weekend</p>
      </div>
      {lastNextStep && (
        <div className="border-b border-slate-100 bg-navy-900 px-5 py-3 text-sm text-white">
          <span className="text-xs font-semibold uppercase tracking-wide text-gold-400">Last week you said you would</span>
          <div className="mt-0.5">{lastNextStep}</div>
        </div>
      )}
      {!editable ? (
        learning ? (
          <dl className="space-y-4 p-5 text-sm">
            {(["learned", "mistake", "next_step"] as const).map((k) =>
              learning[k] ? (
                <div key={k}>
                  <dt className="label">{LEARNING_PROMPTS[k].label}</dt>
                  <dd className="whitespace-pre-line text-slate-700">{learning[k]}</dd>
                </div>
              ) : null,
            )}
          </dl>
        ) : (
          <p className="p-5 text-sm text-slate-500">No learning was written this week.</p>
        )
      ) : (
        <form onSubmit={save} className="space-y-4 p-5">
          <Field k="learned" value={learned} set={setLearned} max={1500} rows={3} required />
          <div className="grid gap-4 md:grid-cols-2">
            <Field k="mistake" value={mistake} set={setMistake} max={1000} rows={3} />
            <Field k="next_step" value={nextStep} set={setNextStep} max={500} rows={3} />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-600">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-gold-500" checked={shared} onChange={(e) => setShared(e.target.checked)} />
              <span><Share2 size={14} className="mr-1 inline text-slate-400" />Share with F3H members <span className="text-xs text-slate-400">(shows on the Learnings wall with your name)</span></span>
            </label>
            <button className="btn-gold" disabled={busy}>
              {busy && <Loader2 size={16} className="animate-spin" />} {learning ? "Update learning" : "Save learning"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function Field({ k, value, set, max, rows, required }: { k: keyof typeof LEARNING_PROMPTS; value: string; set: (v: string) => void; max: number; rows: number; required?: boolean }) {
  const p = LEARNING_PROMPTS[k];
  return (
    <label className="block">
      <span className="label">{p.label}{!required && <span className="ml-1 normal-case tracking-normal text-slate-400">(optional)</span>}</span>
      <textarea className="input resize-y" rows={rows} maxLength={max} placeholder={p.placeholder} value={value} onChange={(e) => set(e.target.value)} required={required} />
    </label>
  );
}
