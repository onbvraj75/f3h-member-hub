import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildWorkbook } from "./excel";
import { emptyPlan, type Plan } from "./calc";
import { CALENDAR_SHEET, HOW, LISTS_SHEET, TABS, TRACKER_SHEET } from "./config";
import { samplePlan } from "./sample";

async function open(file: ArrayBuffer | Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(file as ArrayBuffer);
  return wb;
}
const roundTrip = async (plan: Plan | null) => open((await (await buildWorkbook(plan, "Asha")).xlsx.writeBuffer()) as ArrayBuffer);

describe("planner workbook", () => {
  it("opens on the one-page plan, then has every tab, the calendar and the tracker", async () => {
    const wb = await roundTrip(samplePlan());
    const tabs = TABS.map((t) => t.label);
    expect(wb.worksheets.map((w) => w.name)).toEqual([tabs.at(-1), LISTS_SHEET, ...tabs.slice(0, -1), CALENDAR_SHEET, TRACKER_SHEET]);
    expect(wb.getWorksheet(LISTS_SHEET)!.state).toBe("hidden");
  });
  it("keeps typed text as text, never as a formula", async () => {
    const plan = samplePlan();
    plan.fields.lesson = '=HYPERLINK("http://x","y")';
    const wb = await roundTrip(plan);
    const found: unknown[] = [];
    wb.getWorksheet("2026 review")!.eachRow((row) => found.push(row.getCell(2).value));
    expect(found).toContain('=HYPERLINK("http://x","y")');
  });
  it("uses a format that shows the minus sign wherever a loss is possible", async () => {
    const ws = (await roundTrip(samplePlan())).getWorksheet("Money flow")!;
    const left = ws.getColumn(1).values.indexOf("Left over (or short)");
    expect(ws.getCell(left, 2).numFmt).toContain('-"₹"');
  });
  it("builds a blank planner", async () => {
    const ws = (await roundTrip(null)).getWorksheet("Money flow")!;
    expect([ws.getCell("A4").value, ws.getCell("B4").value]).toEqual(["Monthly income", null]);
  });
});

const hasOffice = (() => {
  try { execFileSync("soffice", ["--version"], { stdio: "ignore" }); return true; } catch { return false; }
})();

// LibreOffice works the formulas out from scratch; they must agree with calc.ts. Skipped where it isn't installed.
describe.skipIf(!hasOffice)("Excel formulas agree with the app", () => {
  const loss = samplePlan();
  Object.assign(loss.fields, { eq_start: 4000000, eq_added: -500000, expenses: 160000, core: 100, ret_sat: null, sys_rules: null, wont: [], ci_1: 2000000, ci_2: 2900000, goal_year: "2028", mind_calm: null });
  const known = samplePlan();
  Object.assign(known.fields, { how: HOW.know, known: -12.5, goal: 3000000, ret_core: 0, ret_sat: 0, core: 50, life_top: null, wont_own: "" });
  const first = emptyPlan();
  Object.assign(first.fields, { how: HOW.first, invest: 5000, income: 40000, goal: 1000000, goal_year: "2035", ret_core: 10, ret_sat: 12, mind_conviction: "Held and hoped" });
  const tooFar = emptyPlan();
  Object.assign(tooFar.fields, { eq_now: 1000, goal: 1e9, goal_year: "2027" });

  it.each([["sample", samplePlan()], ["loss", loss], ["known return", known], ["first year", first], ["impossible goal", tooFar], ["blank", null]] as [string, Plan | null][])("%s", async (_, plan) => {
    const built = await buildWorkbook(plan);
    const want = new Map<string, unknown>();
    built.eachSheet((ws) => ws.eachRow((row) => row.eachCell((cell) => {
      const v = cell.value as ExcelJS.CellFormulaValue | null;
      if (cell.master !== cell || !v || typeof v !== "object" || !("formula" in v)) return;
      want.set(`${ws.name}!${cell.address}`, v.result ?? "");
      cell.value = { formula: v.formula } as ExcelJS.CellFormulaValue; // no stored answer to fall back on
    })));
    expect(want.size).toBeGreaterThan(90);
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
        const same = typeof expected === "number" ? Math.abs(Number(actual) - expected) <= Math.max(1e-6, Math.abs(expected) * 1e-7) : actual === expected;
        if (!same) wrong.push(`${ref} ${v?.formula}: app ${JSON.stringify(expected)}, sheet ${JSON.stringify(actual)}`);
      }
      expect(wrong).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
