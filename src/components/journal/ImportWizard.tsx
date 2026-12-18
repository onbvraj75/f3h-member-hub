"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import clsx from "clsx";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, FileUp, Loader2, Upload } from "lucide-react";
import { buildPosition, positionKey, type Entry } from "@/lib/journal/engine";
import { BROKERS, combineFills, markDuplicates, parseTradeRows, tradeKey, type Broker, type ImportRow, type ParseResult } from "@/lib/journal/importer";
import { dateIN, inr, qty as fmtQty } from "@/lib/journal/format";
import type { Portfolio } from "@/lib/journal/load";

type Match = { symbol: string; exchange: "NSE" | "BSE"; how: string } | null;

async function readRows(file: File): Promise<unknown[][]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    return (await readSheet(file)) as unknown[][];
  }
  if (lower.endsWith(".xls")) throw new Error("Old .xls files can't be read. Open it in Excel or Google Sheets and save as .xlsx or .csv.");
  const text = await file.text();
  return Papa.parse<string[]>(text, { skipEmptyLines: true }).data;
}

export function ImportWizard({ portfolios, entries, initialPortfolio, backHref }: { portfolios: Portfolio[]; entries: Entry[]; initialPortfolio: string; backHref: string }) {
  const router = useRouter();
  const [broker, setBroker] = useState<Broker>("zerodha");
  const [portfolioId, setPortfolioId] = useState(initialPortfolio);
  const [combine, setCombine] = useState(true);
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [fileName, setFileName] = useState("");
  const [matches, setMatches] = useState<Record<string, Match>>({});
  const [edits, setEdits] = useState<Record<string, string>>({}); // stock key → symbol typed by the member
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<"read" | "save" | null>(null);
  const [result, setResult] = useState<{ saved: number; failed: { symbol: string; trades: number; error: string }[] } | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy("read");
    setResult(null);
    setParsed(null);
    setEdits({});
    setExcluded(new Set());
    try {
      const rows = await readRows(file);
      const res = parseTradeRows(rows, broker);
      if (typeof res === "string") return toast.error(res);
      if (res.trades.length === 0) return toast.error("No equity buys or sells were found in this file.");
      setFileName(file.name);
      // Match each distinct stock to an NSE/BSE symbol on the server.
      const seen = new Map<string, { key: string; rawSymbol: string; isin: string | null; name: string | null; exchange: "NSE" | "BSE" }>();
      for (const t of res.trades) seen.set(tradeKey(t), { key: tradeKey(t), rawSymbol: t.rawSymbol, isin: t.isin, name: t.name, exchange: t.exchange });
      const r = await fetch("/api/journal/resolve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [...seen.values()] }) });
      const body = await r.json().catch(() => ({}));
      setMatches(body.matches ?? {});
      setParsed(res);
    } catch (e) {
      toast.error((e as Error).message || "Couldn't read that file.");
    } finally {
      setBusy(null);
    }
  }

  // Rows for the review table, with the member's symbol fixes applied.
  const rows: ImportRow[] = useMemo(() => {
    if (!parsed) return [];
    const base = combineFills(parsed.trades, combine).map((r) => {
      const k = tradeKey(r);
      const m = matches[k];
      const typed = edits[k];
      return { ...r, symbol: (typed ?? m?.symbol ?? "").trim().toUpperCase(), exchange: typed ? r.exchange : (m?.exchange ?? r.exchange) };
    });
    return markDuplicates(base, entries, portfolioId);
  }, [parsed, combine, matches, edits, entries, portfolioId]);

  const included = rows.filter((r) => !excluded.has(r.id) && !r.duplicate && r.symbol);

  // Check each stock as it would be after import (selling more than held is the usual problem).
  const problems = useMemo(() => {
    const out = new Map<string, string>();
    const groups = new Map<string, ImportRow[]>();
    for (const r of included) groups.set(positionKey(r.exchange, r.symbol), [...(groups.get(positionKey(r.exchange, r.symbol)) ?? []), r]);
    for (const [k, list] of groups) {
      const have = entries.filter((e) => e.portfolio_id === portfolioId && positionKey(e.exchange, e.symbol) === k);
      const drafts: Entry[] = list.map((r, i) => ({
        id: r.id, portfolio_id: portfolioId, exchange: r.exchange, symbol: r.symbol, entry_type: r.side, trade_date: r.date,
        qty: r.qty, price: r.price, ratio_new: null, ratio_old: null, note: null, created_at: `9999-01-01T00:00:${String(i % 60).padStart(2, "0")}Z`,
      }));
      try {
        buildPosition([...have, ...drafts]);
      } catch (e) {
        out.set(k, (e as Error).message);
      }
    }
    return out;
  }, [included, entries, portfolioId]);

  const unresolved = rows.filter((r) => !r.symbol && !excluded.has(r.id));
  const dupes = rows.filter((r) => r.duplicate).length;
  const ready = included.filter((r) => !problems.has(positionKey(r.exchange, r.symbol)));
  // Stocks the server couldn't match: the member types their symbol (the box stays while they type).
  const unresolvedKeys = [...new Set(rows.map((r) => tradeKey(r)).filter((k) => !matches[k]))];

  async function save() {
    if (!ready.length) return;
    setBusy("save");
    try {
      const res = await fetch("/api/journal/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portfolio_id: portfolioId,
          entries: ready.map((r) => ({
            exchange: r.exchange, symbol: r.symbol, entry_type: r.side, trade_date: r.date, qty: r.qty, price: r.price,
            note: `Imported from ${BROKERS.find((b) => b.id === (parsed?.broker ?? broker))?.name ?? "broker file"}`,
          })),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) return toast.error(body.error ?? "Import failed.");
      setResult(body);
      toast.success(`${body.saved} trades imported.`);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  const info = BROKERS.find((b) => b.id === broker)!;

  if (result) {
    return (
      <div className="card max-w-2xl p-6">
        <div className="flex items-center gap-2 text-lg font-bold text-navy-900"><CheckCircle2 className="text-emerald-600" /> {result.saved} trades imported</div>
        {result.failed.length > 0 && (
          <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
            <div className="font-semibold">Not imported:</div>
            <ul className="mt-1 list-disc pl-5">{result.failed.map((f) => <li key={f.symbol}>{f.symbol} ({f.trades} trades): {f.error}</li>)}</ul>
          </div>
        )}
        <div className="mt-6 flex gap-2">
          <button className="btn-primary" onClick={() => router.push(backHref)}>Go to my journal</button>
          <button className="btn-ghost" onClick={() => { setResult(null); setParsed(null); }}>Import another file</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card space-y-5 p-6 lg:col-span-2">
          <div>
            <span className="label">Your broker</span>
            <div className="flex flex-wrap gap-2">
              {BROKERS.map((b) => (
                <button key={b.id} type="button" onClick={() => setBroker(b.id)}
                  className={clsx("rounded-xl border px-4 py-2 text-sm font-semibold transition", broker === b.id ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50")}>
                  {b.name}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {portfolios.length > 1 && (
              <div>
                <label className="label" htmlFor="pf">Import into portfolio</label>
                <select id="pf" className="input" value={portfolioId} onChange={(e) => setPortfolioId(e.target.value)}>
                  {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            )}
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
              <input type="checkbox" className="h-4 w-4 accent-[#0B1B3F]" checked={combine} onChange={(e) => setCombine(e.target.checked)} />
              Combine part-fills of the same stock on the same day
            </label>
          </div>
          <label className={clsx("flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition", busy === "read" ? "border-gold-400 bg-gold-50" : "border-slate-200 hover:border-gold-400 hover:bg-gold-50/40")}>
            {busy === "read" ? <Loader2 className="animate-spin text-gold-600" /> : <FileUp className="text-gold-600" />}
            <span className="font-semibold text-navy-900">{fileName || `Choose your ${info.name} file`}</span>
            <span className="text-xs text-slate-500">CSV or Excel (.xlsx). Read in your browser; only the trades you confirm are saved.</span>
            <input type="file" accept=".csv,.xlsx,.xls,text/csv" className="sr-only" disabled={busy !== null} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </section>
        <aside className="card p-6">
          <h2 className="font-bold text-navy-900">How to download from {info.name}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-600">{info.howTo.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="mt-4 text-xs text-slate-400">
            Importing a file twice is safe: trades already in the portfolio are spotted and left out. If your file starts after you first bought a stock, add an Opening balance for it first so sells add up.
          </p>
        </aside>
      </div>

      {parsed && (
        <section className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-navy-900">Review {rows.length} trades</h2>
              <p className="text-xs text-slate-500">
                {ready.length} ready{dupes ? ` · ${dupes} already in your journal` : ""}{unresolved.length ? ` · ${unresolved.length} need a symbol` : ""}{problems.size ? ` · ${problems.size} ${problems.size === 1 ? "stock" : "stocks"} with a problem` : ""}{parsed.skipped.length ? ` · ${parsed.skipped.length} file rows skipped` : ""}
              </p>
            </div>
            <button className="btn-gold" disabled={busy !== null || ready.length === 0} onClick={save}>
              {busy === "save" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Import {ready.length} trades
            </button>
          </div>

          {unresolvedKeys.length > 0 && (
            <div className="border-b border-slate-100 bg-amber-50/60 p-5">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-800"><AlertTriangle size={16} /> Type the NSE symbol for these stocks (or leave blank to skip them)</div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {unresolvedKeys.map((k) => {
                  const sample = rows.find((r) => tradeKey(r) === k)!;
                  return (
                    <label key={k} className="text-sm">
                      <span className="mb-1 block truncate text-slate-600">{sample.name || sample.rawSymbol}{sample.isin ? ` · ${sample.isin}` : ""}</span>
                      <input className="input uppercase" placeholder="e.g. RELIANCE" maxLength={20} value={edits[k] ?? ""} onChange={(e) => setEdits({ ...edits, [k]: e.target.value })} />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {problems.size > 0 && (
            <div className="border-b border-slate-100 bg-rose-50/60 p-5 text-sm text-rose-800">
              <div className="font-semibold">These stocks will be skipped unless fixed:</div>
              <ul className="mt-1 list-disc pl-5">{[...problems].map(([k, msg]) => <li key={k}>{k.split(":")[1]}: {msg} Add an Opening balance for it first, or untick its sells.</li>)}</ul>
            </div>
          )}

          <div className="max-h-[560px] overflow-auto">
            <table className="w-full min-w-[760px]">
              <thead className="sticky top-0 bg-slate-50">
                <tr>
                  <th className="th w-10" />
                  <th className="th">Date</th>
                  <th className="th">Type</th>
                  <th className="th">Stock in file</th>
                  <th className="th">Symbol</th>
                  <th className="th text-right">Qty</th>
                  <th className="th text-right">Price</th>
                  <th className="th text-right">Value</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const off = excluded.has(r.id);
                  const problem = r.symbol ? problems.get(positionKey(r.exchange, r.symbol)) : undefined;
                  const status = r.duplicate ? "Already in journal" : !r.symbol ? "Needs symbol" : off ? "Skipped" : problem ? "Problem" : "Ready";
                  return (
                    <tr key={r.id} className={clsx((off || r.duplicate) && "opacity-50")}>
                      <td className="td"><input type="checkbox" className="h-4 w-4 accent-[#0B1B3F]" checked={!off && !r.duplicate} disabled={r.duplicate}
                        onChange={(e) => { const s = new Set(excluded); if (e.target.checked) s.delete(r.id); else s.add(r.id); setExcluded(s); }} /></td>
                      <td className="td whitespace-nowrap">{dateIN(r.date)}</td>
                      <td className="td"><span className={clsx("pill", r.side === "BUY" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700")}>{r.side === "BUY" ? "Buy" : "Sell"}</span></td>
                      <td className="td max-w-[200px] truncate text-xs text-slate-500" title={r.name ?? r.rawSymbol}>{r.rawSymbol || r.name}{r.lines.length > 1 && <span className="ml-1 text-slate-400">({r.lines.length} fills)</span>}</td>
                      <td className="td font-semibold text-navy-900">{r.symbol || "—"}<span className="ml-1 text-xs font-normal text-slate-400">{r.symbol && r.exchange}</span></td>
                      <td className="td text-right tabular-nums">{fmtQty(r.qty)}</td>
                      <td className="td text-right tabular-nums">{inr(r.price, 2)}</td>
                      <td className="td text-right tabular-nums">{inr(r.qty * r.price)}</td>
                      <td className="td"><span className={clsx("pill", status === "Ready" ? "bg-emerald-50 text-emerald-700" : status === "Problem" ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-600")}>{status}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {parsed.skipped.length > 0 && (
            <details className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              <summary className="cursor-pointer">{parsed.skipped.length} rows in the file were skipped</summary>
              <ul className="mt-2 space-y-0.5">{parsed.skipped.slice(0, 50).map((s) => <li key={s.line}>Row {s.line}: {s.reason}</li>)}</ul>
            </details>
          )}
        </section>
      )}
    </div>
  );
}
