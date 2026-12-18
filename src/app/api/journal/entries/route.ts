import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { quote } from "@/lib/market/data";
import { validateStock, type Entry } from "@/lib/journal/engine";
import { ENTRY_COLUMNS, parseEntryInput, tickerFor, toEntry, type EntryInput } from "@/lib/journal/shared";
import { todayIST } from "@/lib/journal/format";

// Add, change or delete one journal entry. Row-level security limits every query to the signed-in member;
// these handlers add the checks the database can't do alone (e.g. never selling more shares than held).

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function stockEntries(supabase: Awaited<ReturnType<typeof createClient>>, portfolioId: string, exchange: string, symbol: string) {
  const { data, error } = await supabase
    .from("journal_entries")
    .select(ENTRY_COLUMNS)
    .eq("portfolio_id", portfolioId)
    .eq("exchange", exchange)
    .eq("symbol", symbol);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toEntry(r as Record<string, unknown>));
}

const asEntry = (id: string, input: EntryInput, created_at: string): Entry => ({ id, created_at, ...input });

/** True if Yahoo knows the stock, or if the price feed itself seems down (so members aren't blocked). */
async function stockExists(exchange: string, symbol: string): Promise<boolean> {
  if (await quote(tickerFor(exchange, symbol))) return true;
  return !(await quote(exchange === "BSE" ? "RELIANCE.BO" : "RELIANCE.NS"));
}

async function session() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function POST(req: Request) {
  const { supabase, user } = await session();
  if (!user) return fail("Please sign in again.", 401);
  const input = parseEntryInput(await req.json().catch(() => ({})), todayIST());
  if (typeof input === "string") return fail(input);

  try {
    const existing = await stockEntries(supabase, input.portfolio_id, input.exchange, input.symbol);
    if (existing.length === 0 && !(await stockExists(input.exchange, input.symbol))) {
      return fail(`${input.symbol} wasn't found on ${input.exchange}. Check the symbol${input.exchange === "BSE" ? " or BSE code" : ""}.`);
    }
    if (existing.length === 0 && input.entry_type !== "BUY" && input.entry_type !== "OPENING") {
      return fail(`You don't hold ${input.symbol} in this portfolio yet. Add a Buy or Opening balance first.`);
    }
    const problem = validateStock([...existing, asEntry("new", input, new Date().toISOString())]);
    if (problem) return fail(problem);
    const { error } = await supabase.from("journal_entries").insert(input);
    if (error) return fail(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}

export async function PATCH(req: Request) {
  const { supabase, user } = await session();
  if (!user) return fail("Please sign in again.", 401);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const input = parseEntryInput(await req.json().catch(() => ({})), todayIST());
  if (typeof input === "string") return fail(input);

  const { data: oldRow } = await supabase.from("journal_entries").select(ENTRY_COLUMNS).eq("id", id).maybeSingle();
  if (!oldRow) return fail("That entry wasn't found.", 404);
  const old = toEntry(oldRow as Record<string, unknown>);
  try {
    const target = await stockEntries(supabase, input.portfolio_id, input.exchange, input.symbol);
    const sameStock = old.portfolio_id === input.portfolio_id && old.exchange === input.exchange && old.symbol === input.symbol;
    if (!sameStock && target.length === 0 && !(await stockExists(input.exchange, input.symbol))) {
      return fail(`${input.symbol} wasn't found on ${input.exchange}.`);
    }
    const problem = validateStock([...target.filter((e) => e.id !== id), asEntry(id, input, old.created_at)]);
    if (problem) return fail(problem);
    if (!sameStock) {
      const before = await stockEntries(supabase, old.portfolio_id, old.exchange, old.symbol);
      const left = validateStock(before.filter((e) => e.id !== id));
      if (left) return fail(`Moving this entry would break ${old.symbol}: ${left}`);
    }
    const { error } = await supabase.from("journal_entries").update(input).eq("id", id);
    if (error) return fail(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}

export async function DELETE(req: Request) {
  const { supabase, user } = await session();
  if (!user) return fail("Please sign in again.", 401);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const { data: oldRow } = await supabase.from("journal_entries").select(ENTRY_COLUMNS).eq("id", id).maybeSingle();
  if (!oldRow) return fail("That entry wasn't found.", 404);
  const old = toEntry(oldRow as Record<string, unknown>);
  try {
    const rest = (await stockEntries(supabase, old.portfolio_id, old.exchange, old.symbol)).filter((e) => e.id !== id);
    const problem = validateStock(rest);
    if (problem) return fail(`Can't delete this entry: ${problem} Delete or change the later sell first.`);
    const { error } = await supabase.from("journal_entries").delete().eq("id", id);
    if (error) return fail(error.message);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail((e as Error).message, 500);
  }
}
