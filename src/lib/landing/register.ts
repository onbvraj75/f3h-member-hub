// Sign-up validation shared by the form (instant feedback) and the API route (the real check).

export interface RegistrationInput {
  name: string;
  email: string;
  /** 10-digit Indian mobile, no country code. */
  phone: string;
  consent: boolean;
  eventId: string;
  variant?: string | null;
  utm?: Partial<Record<UtmKey, string>>;
  pageUrl?: string | null;
}

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export type FieldErrors = Partial<Record<"name" | "email" | "phone" | "consent", string>>;

/** Strip spaces, dashes and a leading +91 / 91 / 0 to get the 10-digit number. */
export function normalizePhone(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

export function isValidIndianMobile(phone: string): boolean {
  return /^[6-9]\d{9}$/.test(phone);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

export function validateRegistration(input: {
  name: string;
  email: string;
  phone: string;
  consent: boolean;
}): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80) errors.name = "మీ పేరు రాయండి";
  if (!isValidEmail(input.email.trim())) errors.email = "సరైన email రాయండి";
  if (!isValidIndianMobile(normalizePhone(input.phone))) errors.phone = "10 అంకెల WhatsApp number రాయండి";
  if (!input.consent) errors.consent = "Class updates కోసం అనుమతి ఇవ్వండి";
  return errors;
}

/** Parse and clean an untrusted request body. Returns the clean input or the field errors. */
export function parseRegistration(
  body: unknown,
): { ok: true; value: RegistrationInput } | { ok: false; errors: FieldErrors } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const raw = {
    name: str(b.name, 80),
    email: str(b.email, 254).toLowerCase(),
    phone: str(b.phone, 20),
    consent: b.consent === true,
  };
  const errors = validateRegistration(raw);
  if (Object.keys(errors).length) return { ok: false, errors };

  const utmIn = (b.utm && typeof b.utm === "object" ? b.utm : {}) as Record<string, unknown>;
  const utm: Partial<Record<UtmKey, string>> = {};
  for (const k of UTM_KEYS) {
    const v = str(utmIn[k], 200);
    if (v) utm[k] = v;
  }
  const eventId = str(b.eventId, 64);
  return {
    ok: true,
    value: {
      ...raw,
      name: raw.name.replace(/\s+/g, " "),
      phone: normalizePhone(raw.phone),
      eventId: /^[A-Za-z0-9-]{8,64}$/.test(eventId) ? eventId : crypto.randomUUID(),
      variant: str(b.variant, 20) || null,
      utm,
      pageUrl: str(b.pageUrl, 500) || null,
    },
  };
}
