import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildWorkbook } from "./excel";
import { emptyPlan, type Plan } from "./calc";
import { FREEDOM_SHEET, SUMMARY_SHEET, TABS, TRACKER_SHEET } from "./config";
import { samplePlan } from "./sample";

async function open(file: ArrayBuffer | Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(file as ArrayBuffer);
  return wb;
}
const roundTrip = async (plan: Plan | null) => open((await (await buildWorkbook(plan, "Asha")).xlsx.writeBuffer()) as ArrayBuffer);

describe("planner workbook", () => {
  it("has the summary, every tab, the freedom path and the tracker", async () => {
    const wb = await roundTrip(samplePlan());
    expect(wb.worksheets.map((w) => w.name)).toEqual([SUMMARY_SHEET, ...TABS.filter((t) => t.id !== "summary").map((t) => t.label), FREEDOM_SHEET, TRACKER_SHEET]);
  });
  it("keeps typed text as text, never as a formula", async () => {
    const plan = samplePlan();
    plan.fields.r_win = '=HYPERLINK("http://x","y")';
    const wb = await roundTrip(plan);
    const found: unknown[] = [];
    wb.getWorksheet("2026 review")!.eachRow((row) => found.push(row.getCell(2).value));
    expect(found).toContain('=HYPERLINK("http://x","y")');
  });
  it("uses a format that shows the minus sign wherever a loss is possible", async () => {
    const ws = (await roundTrip(samplePlan())).getWorksheet("2026 review")!;
    const gains = ws.getColumn(1).values.indexOf("Profit booked from investments");
    expect(ws.getCell(gains, 2).numFmt).toContain('-"₹"');
  });
  it("builds a blank planner", async () => {
    const wb = await roundTrip(null);
    expect(wb.getWorksheet("2027 budget")!.getCell("A6").value).toBe("Salary");
    expect(wb.getWorksheet("2027 budget")!.getCell("B6").value).toBeNull();
  });
});

const hasOffice = (() => {
  try { execFileSync("soffice", ["--version"], { stdio: "ignore" }); return true; } catch { return false; }
})();

// LibreOffice works the formulas out from scratch; they must agree with calc.ts. Skipped where it isn't installed.
describe.skipIf(!hasOffice)("Excel formulas agree with the app", () => {
  const tight = samplePlan();
  Object.assign(tight.fields, { b_sip: 60000, p_depend: "No", f_spend: 900000, f_multiple: 25, t_gold: 20, p_have: 900000, pw_will: true, pw_list: true, pw_family: true, p_health: null });
  tight.rows.debts = [{ name: "Card", amount: 90000, rate: 40, emi: 2000 }, { name: "From a friend", amount: 50000, rate: 0, emi: 5000 }];
  tight.rows.goals = [{ name: "No growth", target: 120000, year: "2027", ret: 0 }, { name: "Already there", target: 1000, year: "2030", have: 5000 }];
  const never = emptyPlan();
  Object.assign(never.fields, { b_salary: 50000, b_household: 45000, r_salary: 600000, p_depend: "Yes" });

  it.each([["sample", samplePlan()], ["tight", tight], ["never free", never], ["blank", null]] as [string, Plan | null][])("%s", async (_, plan) => {
    const built = await buildWorkbook(plan);
    const want = new Map<string, unknown>();
    built.eachSheet((ws) => ws.eachRow((row) => row.eachCell((cell) => {
      const v = cell.value as ExcelJS.CellFormulaValue | null;
      if (cell.master !== cell || !v || typeof v !== "object" || !("formula" in v)) return;
      want.set(`${ws.name}!${cell.address}`, v.result ?? "");
      cell.value = { formula: v.formula } as ExcelJS.CellFormulaValue; // no stored answer to fall back on
    })));
    expect(want.size).toBeGreaterThan(200);
    const dir = mkdtempSync(join(tmpdir(), "planner-"));
    try {
      writeFileSync(join(dir, "in.xlsx"), Buffer.from((await built.xlsx.writeBuffer()) as ArrayBuffer));
      execFileSync("soffice", [`-env:UserInstallation=file://${dir}/profile`, "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", join(dir, "out"), join(dir, "in.xlsx")], { stdio: "ignore" });
      const got = await open(readFileSync(join(dir, "out", "in.xlsx")));
      const wrong: string[] = [];
      for (const [ref, expected] of want) {
        const [sheet, address] = ref.split("!");
        const v = got.getWorksheet(sheet)!.getCell(address).value as ExcelJS.CellFormulaValue;
        const actual = v?.result ?? "";
        const same = typeof expected === "number" ? Math.abs(Number(actual) - expected) <= Math.max(1e-6, Math.abs(expected) * 1e-9) : actual === expected;
        if (!same) wrong.push(`${ref} ${v?.formula}: app ${JSON.stringify(expected)}, sheet ${JSON.stringify(actual)}`);
      }
      expect(wrong).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
