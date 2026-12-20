// Server-only: enrol a webinar sign-up in the free Graphy course.
// Ported from the Lovable site, where it was tested against the live Graphy API on 20 Dec 2026:
// - Graphy answers HTTP 200 even for errors, with the reason in an "error" object.
// - It wants the mobile with +91 and rejects every countryCode value, so none is sent.
// - A known mobile on a new learner gives code 25; the assign call below settles it either way.
// The Merchant ID and key never leave the server and are scrubbed from stored errors.

const GRAPHY_API = "https://api.ongraphy.com/public/v1";
const CALL_TIMEOUT_MS = 8000;

export type GraphyStatus = "enrolled" | "already_enrolled" | "failed" | "skipped_no_keys";

export interface GraphyLearner {
  email: string;
  name: string;
  /** 10-digit Indian mobile. */
  phone: string;
  productId: string;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  eventId?: string | null;
}

export interface GraphyOutcome {
  status: Exclude<GraphyStatus, "skipped_no_keys">;
  error: string | null;
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

async function graphyPost(fetchImpl: FetchLike, path: string, fields: Record<string, string>) {
  try {
    const res = await fetchImpl(`${GRAPHY_API}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    const text = await res.text();
    let message = text;
    let okBody = true;
    try {
      const json = JSON.parse(text) as Record<string, unknown>;
      const err = json["error"];
      const m =
        (err && typeof err === "object" ? (err as Record<string, unknown>)["message"] : err) ??
        json["message"] ??
        json["msg"];
      message = typeof m === "string" ? m : text;
      const st = json["status"];
      okBody = !(typeof st === "string" && /fail|error/i.test(st)) && err === undefined;
    } catch {
      /* not JSON */
    }
    return { ok: res.ok && okBody, message: `${res.status} ${message}`.slice(0, 300) };
  } catch (e) {
    return { ok: false, message: e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network error" };
  }
}

/** Create the learner (an existing learner is fine), then assign the product. */
export async function enrolWithGraphy(
  creds: { mid: string; key: string },
  learner: GraphyLearner,
  fetchImpl: FetchLike = fetch,
): Promise<GraphyOutcome> {
  const scrub = (s: string) => s.split(creds.key).join("***").split(creds.mid).join("***").slice(0, 500);
  const mobile = `+91${learner.phone}`;

  const created = await graphyPost(fetchImpl, "/learners", {
    mid: creds.mid,
    key: creds.key,
    email: learner.email,
    name: learner.name,
    mobile,
    sendEmail: "true",
  });

  const assignFields: Record<string, string> = {
    mid: creds.mid,
    key: creds.key,
    email: learner.email,
    productId: learner.productId,
    phone: mobile,
  };
  if (learner.utmSource) assignFields["utmSource"] = learner.utmSource;
  if (learner.utmMedium) assignFields["utmMedium"] = learner.utmMedium;
  if (learner.utmCampaign) assignFields["utmCampaign"] = learner.utmCampaign;
  if (learner.utmContent) assignFields["utmContent"] = learner.utmContent;
  if (learner.eventId) assignFields["eventId"] = learner.eventId;

  const assigned = await graphyPost(fetchImpl, "/assign", assignFields);
  if (assigned.ok) return { status: "enrolled", error: null };
  if (/already assigned/i.test(assigned.message)) return { status: "already_enrolled", error: null };
  const parts = [`assign: ${assigned.message}`];
  if (!created.ok) parts.unshift(`learner: ${created.message}`);
  return { status: "failed", error: scrub(parts.join(" | ")) };
}
