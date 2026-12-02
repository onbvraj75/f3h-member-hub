import { describe, expect, it } from "vitest";
import { parseMemberCsv } from "./csv";

describe("parseMemberCsv", () => {
  it("accepts flexible headers and classifies rows", () => {
    const csv = `Name,Email ID,Mobile Number
Asha Rao,ASHA@example.com,98450 00000
Vikram,vikram@example.com,
Bad Row,not-an-email,1
,noname@example.com,2
Asha again,asha@example.com,3`;
    const rows = parseMemberCsv(csv, new Set(["vikram@example.com"]));
    expect(rows.map((r) => r.status)).toEqual(["new", "update", "invalid", "invalid", "duplicate"]);
    expect(rows[0]).toMatchObject({ full_name: "Asha Rao", email: "asha@example.com", phone: "98450 00000" });
  });
});
