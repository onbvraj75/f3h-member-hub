import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SITE } from "@/lib/landing/content";
import { enrolWithGraphy, type GraphyStatus } from "@/lib/landing/graphy";
import { parseRegistration } from "@/lib/landing/register";
import { upcomingClass } from "@/lib/landing/schedule";
import { SUPABASE_URL } from "@/lib/supabase/env";

// Graphy can take a few seconds per call; give the whole sign-up room to finish.
export const maxDuration = 30;
export const dynamic = "force-dynamic";

function adminClient() {
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  // Honeypot: real people never see or fill this field.
  if (body && typeof body === "object" && (body as Record<string, unknown>).company) {
    return NextResponse.json({ ok: true, eventId: crypto.randomUUID(), graphy: "skipped_no_keys" });
  }

  const parsed = parseRegistration(body);
  if (!parsed.ok) return NextResponse.json({ ok: false, error: "invalid", fields: parsed.errors }, { status: 422 });
  const r = parsed.value;

  const db = adminClient();
  if (!db) {
    console.error("Landing sign-up: SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL is not set");
    return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
  }

  const classSlot = upcomingClass();
  const { error: insertError } = await db.from("webinar_registrations").insert({
    event_id: r.eventId,
    name: r.name,
    email: r.email,
    phone: r.phone,
    consent: r.consent,
    class_starts_at: classSlot.start.toISOString(),
    variant: r.variant,
    utm_source: r.utm?.utm_source ?? null,
    utm_medium: r.utm?.utm_medium ?? null,
    utm_campaign: r.utm?.utm_campaign ?? null,
    utm_content: r.utm?.utm_content ?? null,
    utm_term: r.utm?.utm_term ?? null,
    page_url: r.pageUrl,
  });
  // 23505 = this event id is already saved (a double tap or a retry): carry on as one sign-up.
  if (insertError && insertError.code !== "23505") {
    console.error("Landing sign-up: insert failed", insertError.code);
    return NextResponse.json({ ok: false, error: "save_failed" }, { status: 500 });
  }

  const { data: row } = await db
    .from("webinar_registrations")
    .select("id, graphy_status")
    .eq("event_id", r.eventId)
    .maybeSingle();

  let graphy: GraphyStatus = (row?.graphy_status as GraphyStatus) ?? "failed";
  if (row && graphy !== "enrolled" && graphy !== "already_enrolled") {
    const mid = process.env.GRAPHY_MID;
    const key = process.env.GRAPHY_API_KEY;
    let error: string | null = null;
    if (!mid || !key) {
      graphy = "skipped_no_keys";
    } else {
      const outcome = await enrolWithGraphy(
        { mid, key },
        {
          email: r.email,
          name: r.name,
          phone: r.phone,
          productId: SITE.graphyProductId,
          utmSource: r.utm?.utm_source,
          utmMedium: r.utm?.utm_medium,
          utmCampaign: r.utm?.utm_campaign,
          utmContent: r.utm?.utm_content,
          eventId: r.eventId,
        },
      );
      graphy = outcome.status;
      error = outcome.error;
    }
    const enrolled = graphy === "enrolled" || graphy === "already_enrolled";
    await db
      .from("webinar_registrations")
      .update({
        graphy_status: graphy,
        graphy_error: error,
        graphy_enrolled_at: enrolled ? new Date().toISOString() : null,
      })
      .eq("id", row.id);
  }

  // Optional copy to a Google Sheet (Apps Script web app). Never blocks or fails the sign-up.
  const sheetUrl = process.env.SHEET_WEBHOOK_URL;
  if (sheetUrl && !insertError) {
    try {
      await fetch(sheetUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          created_at: new Date().toISOString(),
          name: r.name,
          email: r.email,
          phone: r.phone,
          class_starts_at: classSlot.start.toISOString(),
          variant: r.variant,
          ...r.utm,
          graphy_status: graphy,
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      console.error("Landing sign-up: sheet webhook failed");
    }
  }

  return NextResponse.json({ ok: true, eventId: r.eventId, graphy });
}
