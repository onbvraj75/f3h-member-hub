import Papa from "papaparse";

export interface ImportRow {
  full_name: string;
  email: string;
  phone: string;
  status: "new" | "update" | "duplicate" | "invalid";
  reason?: string;
}

const pick = (row: Record<string, string>, keys: string[]) => {
  for (const k of Object.keys(row)) {
    const norm = k.trim().toLowerCase().replace(/[^a-z]/g, "");
    if (keys.includes(norm)) return (row[k] ?? "").trim();
  }
  return "";
};

/** Parse a member CSV (columns: full_name/name, email, phone/mobile) and classify each row. */
export function parseMemberCsv(text: string, existingEmails: Set<string>): ImportRow[] {
  const parsed = Papa.parse<Record<string, string>>(text.trim(), { header: true, skipEmptyLines: true });
  const seen = new Set<string>();
  return parsed.data.map((r) => {
    const full_name = pick(r, ["fullname", "name", "membername"]);
    const email = pick(r, ["email", "emailid", "emailaddress", "mail"]).toLowerCase();
    const phone = pick(r, ["phone", "phonenumber", "mobile", "mobilenumber", "phoneno", "whatsapp"]);
    if (!/^\S+@\S+\.\S+$/.test(email)) return { full_name, email, phone, status: "invalid", reason: "Missing or invalid email" };
    if (!full_name) return { full_name, email, phone, status: "invalid", reason: "Missing name" };
    if (seen.has(email)) return { full_name, email, phone, status: "duplicate", reason: "Repeated in this file" };
    seen.add(email);
    return { full_name, email, phone, status: existingEmails.has(email) ? "update" : "new" };
  });
}

export function toCsv(rows: Record<string, string | number | boolean | null>[]): string {
  return Papa.unparse(rows);
}
