import { NextResponse } from "next/server";
import { buildWorkbook } from "@/lib/planner/excel";
import { PLAN_YEAR } from "@/lib/planner/config";
import { loadPlan } from "@/lib/planner/load";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** The member's own plan as Excel, or an empty planner with ?blank=1. */
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const blank = new URL(request.url).searchParams.get("blank") === "1";
  let plan = null, name = "";
  if (!blank) {
    const [loaded, member] = await Promise.all([loadPlan(), supabase.from("members").select("full_name").eq("user_id", user.id).maybeSingle()]);
    if (loaded.error) return NextResponse.json({ error: "Your plan could not be loaded. Please try again." }, { status: 503 });
    plan = loaded.plan;
    name = String(plan.fields.name ?? "").trim() || (member.data?.full_name ?? "");
  }
  const file = await (await buildWorkbook(plan, name)).xlsx.writeBuffer();
  return new NextResponse(file as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="F3H-${PLAN_YEAR}-planner${blank ? "-blank" : ""}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
