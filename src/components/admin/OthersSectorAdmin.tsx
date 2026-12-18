"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Save, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MAX_CUSTOM_STOCKS, isValidSymbol, normalizeSymbol } from "@/lib/market/custom-shared";

type Check = { symbol: string; found: boolean; name: string | null; price: number | null };

export function OthersSectorAdmin({ initial, updatedAt }: { initial: string[]; updatedAt: string | null }) {
  const router = useRouter();
  const [values, setValues] = useState<string[]>(Array.from({ length: MAX_CUSTOM_STOCKS }, (_, i) => initial[i] ?? ""));
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const symbols = values.map(normalizeSymbol).filter(Boolean);
    const bad = symbols.filter((s) => !isValidSymbol(s));
    if (bad.length) return toast.error(`Not a valid NSE symbol: ${bad.join(", ")}`);
    if (new Set(symbols).size !== symbols.length) return toast.error("Each stock can only be entered once.");

    setSaving(true);
    try {
      if (symbols.length) {
        const res = await fetch(`/api/stocks/check?symbols=${encodeURIComponent(symbols.join(","))}`);
        const body = (await res.json().catch(() => null)) as { results: Check[] } | null;
        if (body) {
          setChecks(Object.fromEntries(body.results.map((r) => [r.symbol, r])));
          const missing = body.results.filter((r) => !r.found).map((r) => r.symbol);
          // If none are found the price feed is probably down, so save anyway rather than block the admin.
          if (missing.length && missing.length < body.results.length) {
            toast.error(`No NSE price data found for ${missing.join(", ")}. Check the symbol and try again.`);
            return;
          }
          if (missing.length) toast.warning("Couldn't reach the price feed to check these symbols. Saving them anyway.");
        }
      }
      const { error } = await createClient()
        .from("custom_sector")
        .upsert({ id: 1, symbols, updated_at: new Date().toISOString() });
      if (error) return toast.error(error.message);
      setValues(Array.from({ length: MAX_CUSTOM_STOCKS }, (_, i) => symbols[i] ?? ""));
      toast.success(symbols.length ? "Saved. The Others sector is live on the Sectors screen." : "Cleared. The Others sector is hidden.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card max-w-2xl space-y-4 p-6">
      {values.map((v, i) => {
        const c = checks[normalizeSymbol(v)];
        return (
          <div key={i}>
            <label className="label" htmlFor={`stock-${i}`}>Stock {i + 1}</label>
            <div className="flex items-center gap-3">
              <input
                id={`stock-${i}`}
                className="input uppercase"
                placeholder={["e.g. RELIANCE", "e.g. TATAELXSI", "e.g. M&M", "", ""][i]}
                value={v}
                maxLength={24}
                onChange={(e) => setValues(values.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <span className="w-56 shrink-0 truncate text-xs">
                {c && (c.found ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 size={14} /> {c.name}</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-600"><XCircle size={14} /> Not found on NSE</span>
                ))}
              </span>
            </div>
          </div>
        );
      })}
      <p className="text-xs text-slate-500">
        Use the NSE trading symbol, for example HDFCBANK or BAJAJ-AUTO. Leave all boxes empty to hide the Others sector.
      </p>
      <div className="flex items-center justify-between border-t border-slate-100 pt-4">
        <span className="text-xs text-slate-400">
          {updatedAt ? `Last saved ${new Date(updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })} IST · ` : ""}
          <Link href="/sectors" className="underline hover:text-navy-900">View Sectors screen</Link>
        </span>
        <button className="btn-primary" disabled={saving}>
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save stocks
        </button>
      </div>
    </form>
  );
}
