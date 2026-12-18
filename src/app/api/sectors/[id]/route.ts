import { NextResponse } from "next/server";
import { sectorById } from "@/lib/market/sectors";
import { sectorStocks } from "@/lib/market/data";
import { OTHERS_ID, loadOthersSector } from "@/lib/market/custom";

// Signed-in only: the middleware redirects anyone without a session to /login.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sector = id === OTHERS_ID ? await loadOthersSector() : sectorById(id);
  if (!sector) return NextResponse.json({ error: "Unknown sector" }, { status: 404 });
  const stocks = await sectorStocks(sector);
  if (stocks.length === 0) return NextResponse.json({ error: "Market data is unavailable right now. Try again in a few minutes." }, { status: 502 });
  return NextResponse.json({ sector: { id: sector.id, name: sector.name }, stocks, universe: sector.id === OTHERS_ID ? "admin" : "index", asOf: new Date().toISOString() });
}
