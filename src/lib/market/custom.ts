import { createClient } from "@/lib/supabase/server";
import type { Sector } from "./sectors";

import { MAX_CUSTOM_STOCKS, OTHERS_ID, isValidSymbol, normalizeSymbol } from "./custom-shared";

export { MAX_CUSTOM_STOCKS, OTHERS_ID, isValidSymbol, normalizeSymbol };

/** The admin-picked "Others" sector, or null when no stocks are set (or the table isn't created yet). */
export async function loadOthersSector(): Promise<Sector | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("custom_sector").select("name, symbols").eq("id", 1).maybeSingle<{ name: string; symbols: string[] }>();
  const symbols = (data?.symbols ?? []).map(normalizeSymbol).filter(isValidSymbol).slice(0, MAX_CUSTOM_STOCKS);
  if (symbols.length === 0) return null;
  return { id: OTHERS_ID, name: data?.name || "Others", index: "", stocks: symbols };
}
