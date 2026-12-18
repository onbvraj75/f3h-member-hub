import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { positionKey, validateStock, type Entry } from "@/lib/journal/engine";
import { ENTRY_COLUMNS, parseEntryInput, toEntry, type EntryInput } from "@/lib/journal/shared";
import { todayIST } from "@/lib/journal/format";

// Saves many trades from a broker file at once. Each stock is checked as a whole together with what is
// already in the portfolio (e.g. no selling more than held); a stock that fails is skipped, the rest are saved.

const MAX_ROWS = 3000;

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { portfolio_id?: string; entries?: Record<string, unknown>[] };
  const raw = body.entries ?? [];
  if (!raw.length) return NextResponse.json({ error: "Nothing to import." }, { status: 400 });
  if (raw.length > MAX_ROWS) return NextResponse.json({ error: `Import at most ${MAX_ROWS} trades at a time. Split the file by year.` }, { status: 400 });

  const today = todayIST();
  const inputs: EntryInput[] = [];
  for (const [i, r] of raw.entries()) {
    const parsed = parseEntryInput({ ...r, portfolio_id: body.portfolio_id }, today);
    if (typeof parsed === "string") return NextResponse.json({ error: `Row ${i + 1}: ${parsed}` }, { status: 400 });
    if (parsed.entry_type !== "BUY" && parsed.entry_type !== "SELL") return NextResponse.json({ error: `Row ${i + 1}: only buys and sells can be imported.` }, { status: 400 });
    inputs.push(parsed);
  }

  const { data: existingRows, error } = await supabase.from("journal_entries").select(ENTRY_COLUMNS).eq("portfolio_id", body.portfolio_id!);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const existing = (existingRows ?? []).map((r) => toEntry(r as Record<string, unknown>));

  const groups = new Map<string, EntryInput[]>();
  for (const e of inputs) {
    const k = positionKey(e.exchange, e.symbol);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }

  const now = Date.now();
  const toSave: EntryInput[] = [];
  const failed: { symbol: string; trades: number; error: string }[] = [];
  for (const [k, list] of groups) {
    const drafts: Entry[] = list.map((e, i) => ({ ...e, id: `import-${i}`, created_at: new Date(now + i).toISOString() }));
    const problem = validateStock([...existing.filter((e) => positionKey(e.exchange, e.symbol) === k), ...drafts]);
    if (problem) failed.push({ symbol: list[0].symbol, trades: list.length, error: problem });
    else toSave.push(...list);
  }

  for (let i = 0; i < toSave.length; i += 500) {
    const { error: insErr } = await supabase.from("journal_entries").insert(toSave.slice(i, i + 500));
    if (insErr) return NextResponse.json({ error: insErr.message, saved: i, failed }, { status: 500 });
  }
  return NextResponse.json({ saved: toSave.length, failed });
}
