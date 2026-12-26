// Builds the Excel copy of a plan. Totals are live formulas, so the file keeps working after download.
// Each formula also carries the value worked out by calc.ts, for phone previews that don't calculate.
import ExcelJS from "exceljs";
import { byUrgency, compute, COSTLY_RATE, emptyPlan, healthChecks, healthScore, valueOf, type Plan, type Results, type Row, type Value } from "./calc";
import { ASSET_CLASSES, COLUMN_WIDTHS, DISCLAIMER, FREEDOM_SHEET, PAPERWORK, PLAN_YEAR, REVIEW_YEAR, SUMMARY_SHEET, TABS, TRACKER_SHEET, type Field, type Tab } from "./config";

const NAVY = "FF0B1B3F", GOLD = "FFE0A526", INPUT = "FFFDF8EC", LINE = "FFE2E8F0", MUTED = "FF64748B", WHITE = "FFFFFFFF";
// Lakh and crore grouping, for amounts that are never negative: some apps drop the minus sign with this format.
const INR = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"#,##0';
const INR_SIGNED = '"₹"#,##0;[Red]-"₹"#,##0';
const PCT = "0%";
const TABLE_ROWS = 10; // blank rows to fill in, or more if the plan already has more

type Cell = ExcelJS.Cell;
type Format = "inr" | "signed" | "points" | "pct" | "num" | "text";
const FORMATS: Record<Format, string> = { inr: INR, signed: INR_SIGNED, points: '0.0', pct: PCT, num: "0", text: "@" };
const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const border: Partial<ExcelJS.Borders> = { top: { style: "thin", color: { argb: LINE } }, bottom: { style: "thin", color: { argb: LINE } }, left: { style: "thin", color: { argb: LINE } }, right: { style: "thin", color: { argb: LINE } } };
const sheetName = (t: Tab) => t.label;
const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;

export async function buildWorkbook(source: Plan | null, memberName = ""): Promise<ExcelJS.Workbook> {
  const plan = source ?? emptyPlan();
  const r = compute(plan);
  const wb = new ExcelJS.Workbook();
  wb.creator = "F3H Member Hub";
  wb.calcProperties.fullCalcOnLoad = true;

  /** Where each answer, table column and result ended up, e.g. at("b_salary") → '2027 budget'!$B$6 */
  const where = new Map<string, string>();
  const at = (key: string) => {
    const a = where.get(key);
    if (!a) throw new Error(`No cell for ${key}`);
    return a;
  };
  const sum = (...keys: string[]) => `SUM(${keys.map(at).join(",")})`;
  // Formulas are written last, when every address is known.
  const later: (() => void)[] = [];
  const formula = (cell: Cell, make: () => string, result: string | number | null, format: Format) => {
    cell.numFmt = FORMATS[format];
    later.push(() => {
      cell.value = { formula: make(), result: result ?? "" } as ExcelJS.CellFormulaValue;
    });
  };

  const summary = wb.addWorksheet(SUMMARY_SHEET, { properties: { tabColor: { argb: GOLD } } });
  const sheets = new Map<string, ExcelJS.Worksheet>();

  function title(ws: ExcelJS.Worksheet, heading: string, sub: string, cols: number) {
    ws.mergeCells(1, 1, 1, cols);
    ws.mergeCells(2, 1, 2, cols);
    const h = ws.getCell(1, 1);
    h.value = heading;
    h.font = { bold: true, size: 16, color: { argb: WHITE } };
    h.fill = fill(NAVY);
    h.alignment = { vertical: "middle", indent: 1 };
    ws.getRow(1).height = 30;
    const s = ws.getCell(2, 1);
    s.value = sub;
    s.font = { italic: true, color: { argb: MUTED } };
    s.alignment = { wrapText: true, vertical: "middle", indent: 1 };
    ws.getRow(2).height = 32;
    ws.views = [{ state: "frozen", ySplit: 2, showGridLines: false }];
    ws.pageSetup = { orientation: "portrait", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }
  function band(ws: ExcelJS.Worksheet, row: number, label: string, cols: number) {
    for (let c = 1; c <= cols; c++) ws.getCell(row, c).fill = fill(GOLD);
    ws.getCell(row, 1).value = label;
    ws.getCell(row, 1).font = { bold: true, color: { argb: NAVY } };
  }
  function input(cell: Cell, f: Field, stored: Value | undefined) {
    const v = valueOf(f, stored);
    cell.fill = fill(INPUT);
    cell.border = border;
    cell.alignment = { wrapText: f.kind === "long" || f.kind === "text", vertical: "top", horizontal: ["money", "percent", "number", "rating"].includes(f.kind) ? "right" : "left" };
    if (f.kind === "check") cell.value = v === true ? "Yes" : "No";
    // Choices that look like numbers (years) stay numbers so formulas can use them.
    else if (f.kind === "choice" && typeof v === "string" && /^\d+$/.test(v)) cell.value = Number(v);
    else if (v !== null) cell.value = v as string | number;
    if (f.kind === "money") cell.numFmt = f.signed ? INR_SIGNED : INR;
    if (f.kind === "percent") cell.numFmt = 'General"%"';
    if (f.kind === "check") cell.dataValidation = { type: "list", allowBlank: true, formulae: ['"Yes,No"'] };
    if (f.kind === "rating") cell.dataValidation = { type: "whole", operator: "between", allowBlank: true, formulae: [1, 5], showErrorMessage: true, error: "Enter 1 to 5" };
    if (f.kind === "choice") {
      const list = f.options!.join(",");
      // Excel splits a typed list on commas and allows 255 characters.
      if (/^\d+$/.test(f.options![0])) cell.dataValidation = { type: "whole", operator: "between", allowBlank: true, formulae: [Number(f.options![0]), Number(f.options!.at(-1))], showErrorMessage: true, error: `Enter a year from ${f.options![0]}` };
      else if (list.length <= 255 && !f.options!.some((o) => o.includes(","))) cell.dataValidation = { type: "list", allowBlank: true, formulae: [`"${list}"`] };
    }
  }

  // Worked-out columns that follow a table's own columns.
  type Extra = { label: string; key: string; format: Format; make: (c: (key: string) => string) => string; result: (i: number) => string | number | null };
  const EXTRAS: Record<string, Extra[]> = {
    debts: [{
      label: "Months left", key: "months", format: "num",
      make: (c) => `IF(N(${c("amount")})<=0,"",IF(${c("emi")}+${c("extra")}<=${c("amount")}*${c("rate")}/1200,"EMI too low",IF(N(${c("rate")})=0,ROUNDUP(${c("amount")}/(${c("emi")}+${c("extra")}),0),ROUNDUP(ROUND(NPER(${c("rate")}/1200,-(${c("emi")}+${c("extra")}),${c("amount")}),6),0))))`,
      result: (i) => (!r.debts[i] || r.debts[i].amount <= 0 ? "" : (r.debts[i].months ?? "EMI too low")),
    }],
    goals: [
      { label: "Months to go", key: "months", format: "num", make: (c) => `IF(N(${c("year")})=0,"",(${c("year")}-${PLAN_YEAR}+1)*12)`, result: (i) => r.goals[i]?.months || "" },
      {
        label: "Invest a month", key: "monthly", format: "inr",
        make: (c) => `IF(OR(N(${c("months")})<=0,N(${c("target")})<=0),"",MAX(0,PMT((1+${c("ret")}/100)^(1/12)-1,${c("months")},${c("have")},-${c("target")})))`,
        result: (i) => (r.goals[i] && r.goals[i].months > 0 && r.goals[i].target > 0 ? r.goals[i].monthly : ""),
      },
    ],
  };

  // Totals shown at the foot of each tab. `key` lets other formulas point at them.
  type Total = { key: string; label: string; format: Format; make: () => string; result: number | string | null };
  const col = (table: string, key: string) => at(`${table}.${key}`);
  const TOTALS: Partial<Record<Tab["id"], Total[]>> = {
    review: [
      { key: "in26", label: "Total money in", format: "signed", make: () => sum("r_salary", "r_business", "r_invest_income", "r_gains", "r_other_in"), result: r.in26 },
      { key: "out26", label: "Total money out", format: "inr", make: () => sum("r_household", "r_emi", "r_education", "r_medical", "r_lifestyle", "r_big"), result: r.out26 },
      { key: "left26", label: "Left over", format: "signed", make: () => `${at("in26")}-${at("out26")}`, result: r.left26 },
      { key: "saveRate26", label: "Savings rate", format: "pct", make: () => `IF(${at("in26")}>0,${at("left26")}/${at("in26")},"")`, result: r.saveRate26 },
      { key: "investRate26", label: "Share of income invested", format: "pct", make: () => `IF(${at("in26")}>0,${at("r_invested")}/${at("in26")},"")`, result: r.investRate26 },
    ],
    networth: [
      { key: "invested", label: "Investments (without your home)", format: "inr", make: () => sum("as_cash", "as_stocks", "as_funds", "as_pf", "as_gold", "as_property", "as_other"), result: r.invested },
      { key: "owned", label: "Total owned", format: "inr", make: () => `${at("invested")}+${at("as_home")}`, result: r.owned },
      { key: "owed", label: "Total owed", format: "inr", make: () => `SUM(${col("debts", "amount")})`, result: r.owed },
      { key: "netWorth", label: "Net worth", format: "signed", make: () => `${at("owned")}-${at("owed")}`, result: r.netWorth },
      { key: "nwChange", label: `Change since the start of ${REVIEW_YEAR}`, format: "signed", make: () => `IF(${at("nw_last")}="","",${at("netWorth")}-${at("nw_last")})`, result: r.nwChange },
      { key: "emi", label: "EMIs a month", format: "inr", make: () => `SUM(${col("debts", "emi")})`, result: r.emi },
      { key: "extra", label: "Extra loan payments a month", format: "inr", make: () => `SUM(${col("debts", "extra")})`, result: r.extra },
      { key: "costly", label: `Owed at ${COSTLY_RATE}% or more`, format: "inr", make: () => `SUMIF(${col("debts", "rate")},">=${COSTLY_RATE}",${col("debts", "amount")})`, result: r.costly },
    ],
    budget: [
      { key: "income", label: "Income a month", format: "inr", make: () => sum("b_salary", "b_business", "b_passive", "b_other_in"), result: r.income },
      { key: "needs", label: "Needs a month", format: "inr", make: () => sum("b_housing", "b_household", "b_education", "b_medical", "b_transport", "b_family"), result: r.needs },
      { key: "wants", label: "Wants a month", format: "inr", make: () => `${at("b_lifestyle")}+${at("b_yearly")}/12`, result: r.wants },
      { key: "loans", label: "EMIs and extra loan payments", format: "inr", make: () => `${at("emi")}+${at("extra")}`, result: r.emi + r.extra },
      { key: "investing", label: "Investing a month", format: "inr", make: () => sum("b_sip", "b_stocks", "b_pf", "b_other_inv"), result: r.investing },
      { key: "spare", label: "Still free (or short) each month", format: "signed", make: () => `${at("income")}-${at("needs")}-${at("wants")}-${at("loans")}-${at("investing")}`, result: r.spare },
      { key: "investRate", label: "Share of income invested", format: "pct", make: () => `IF(${at("income")}>0,${at("investing")}/${at("income")},"")`, result: r.investRate },
    ],
    investing: [
      { key: "beat", label: "You vs the Nifty 50 (points)", format: "points", make: () => `IF(OR(${at("i_return")}="",${at("i_bench")}=""),"",${at("i_return")}-${at("i_bench")})`, result: r.beat },
      { key: "mixTotal", label: "Target mix adds up to", format: "pct", make: () => `SUM(${ASSET_CLASSES.map((c) => at(`t_${c.key}`)).join(",")})/100`, result: r.mixTotal },
      ...ASSET_CLASSES.map((c, i): Total => ({
        key: `now_${c.key}`, label: `Today: ${c.label}`, format: "pct",
        make: () => `IF(${at("invested")}>0,SUM(${c.assets.map(at).join(",")})/${at("invested")},0)`, result: r.mix[i].now,
      })),
      { key: "mixDrift", label: "Biggest distance from target", format: "pct", make: () => `MAX(${ASSET_CLASSES.map((c) => `ABS(${at(`now_${c.key}`)}-${at(`t_${c.key}`)}/100)`).join(",")})`, result: r.mixDrift },
    ],
    goals: [
      { key: "goalsNeed", label: "All goals need, a month", format: "inr", make: () => `SUM(${col("goals", "monthly")})`, result: r.goalsNeed },
      { key: "goalsPlan", label: "You plan to invest, a month", format: "inr", make: () => at("investing"), result: r.investing },
      { key: "goalsReady", label: "Goals with an amount and a year", format: "num", make: () => `COUNT(${col("goals", "monthly")})`, result: r.goalsReady },
    ],
    protection: [
      { key: "emergencyNeed", label: "Emergency fund you need", format: "inr", make: () => `${at("p_months")}*(${at("needs")}+${at("emi")})`, result: r.emergencyNeed },
      { key: "emergencyGap", label: "Emergency fund gap", format: "inr", make: () => `MAX(0,${at("emergencyNeed")}-${at("p_have")})`, result: r.emergencyGap },
      { key: "lifeNeed", label: "Life cover you need", format: "inr", make: () => `IF(${at("p_depend")}="No",0,${at("p_multiple")}*12*(${at("b_salary")}+${at("b_business")})+${at("owed")})`, result: r.lifeNeed },
      { key: "lifeGap", label: "Life cover gap", format: "inr", make: () => `MAX(0,${at("lifeNeed")}-${at("p_cover")})`, result: r.lifeGap },
      { key: "healthGap", label: "Health cover gap", format: "inr", make: () => `MAX(0,${at("p_health_want")}-${at("p_health")})`, result: r.healthGap },
      { key: "paperwork", label: `Paperwork done (of ${PAPERWORK.length})`, format: "num", make: () => PAPERWORK.map((p) => `(${at(p.key)}="Yes")`).join("+"), result: r.paperwork },
    ],
    freedom: [
      { key: "freedomSpend", label: "Expenses used, a year", format: "inr", make: () => `IF(${at("f_spend")}>0,${at("f_spend")},12*(${at("needs")}+${at("wants")}))`, result: r.freedomSpend },
      { key: "freedomNumber", label: "Your freedom number", format: "inr", make: () => `${at("freedomSpend")}*${at("f_multiple")}`, result: r.freedomNumber },
      { key: "freedomShare", label: "How far you have come", format: "pct", make: () => `IF(${at("freedomNumber")}>0,${at("invested")}/${at("freedomNumber")},"")`, result: r.freedomShare },
      {
        key: "freedomYear", label: "Estimated freedom year", format: "num",
        make: () => `IF(${at("freedomNumber")}<=0,"",IFERROR(INDEX(${at("path.year")},MATCH("Yes",${at("path.free")},0)),"Not within 50 years"))`,
        result: r.freedomNumber <= 0 ? "" : (r.freedomYear ?? "Not within 50 years"),
      },
    ],
    action: [
      { key: "actionsTotal", label: "Actions", format: "num", make: () => `COUNTIF(${col("actions", "what")},"?*")`, result: r.actionsTotal },
      { key: "actionsDone", label: "Done", format: "num", make: () => `COUNTIFS(${col("actions", "what")},"?*",${col("actions", "done")},"Yes")`, result: r.actionsDone },
    ],
  };

  for (const tab of TABS) {
    if (tab.id === "summary") continue;
    const ws = wb.addWorksheet(sheetName(tab));
    sheets.set(tab.id, ws);
    const cols = Math.max(3, ...tab.sections.map((s) => (s.table ? s.table.columns.length + (EXTRAS[s.table.key]?.length ?? 0) : 0)));
    COLUMN_WIDTHS.forEach((w, i) => (ws.getColumn(i + 1).width = w));
    title(ws, tab.title, `${tab.intro} Fill in the cream cells.`, cols);
    let row = 4;
    for (const s of tab.sections) {
      band(ws, row++, s.title, cols);
      if (s.detail) {
        ws.mergeCells(row, 1, row, cols);
        const c = ws.getCell(row, 1);
        c.value = s.detail;
        c.font = { italic: true, size: 10, color: { argb: MUTED } };
        c.alignment = { wrapText: true, vertical: "top" };
        ws.getRow(row++).height = 30;
      }
      for (const f of s.fields ?? []) {
        const label = ws.getCell(row, 1);
        label.value = f.label;
        label.alignment = { wrapText: true, vertical: "top" };
        const cell = ws.getCell(row, 2);
        input(cell, f, plan.fields[f.key]);
        const answer = String(cell.value ?? "");
        const note = f.kind === "rating" ? "1 = poor, 5 = excellent" : (f.hint ?? f.placeholder);
        const wide = f.kind === "long" || f.kind === "text";
        if (wide) {
          ws.mergeCells(row, 2, row, cols);
          const lines = Math.max(f.kind === "long" ? 2 : 1, Math.ceil(answer.length / 60) + (answer.match(/\n/g)?.length ?? 0));
          ws.getRow(row).height = Math.min(400, lines * 16);
        } else if (note) {
          ws.getCell(row, 3).value = note;
          ws.getCell(row, 3).font = { italic: true, size: 9, color: { argb: MUTED } };
          ws.getCell(row, 3).alignment = { wrapText: true, vertical: "top", indent: 1 };
        }
        if (!wide && (f.label.length > 38 || (note?.length ?? 0) > 24)) ws.getRow(row).height = 30;
        if (!wide && (note?.length ?? 0) > 50) ws.getRow(row).height = 44;
        where.set(f.key, `${quote(ws.name)}!$B$${row}`);
        row++;
      }
      if (s.table) {
        const t = s.table, extras = EXTRAS[t.key] ?? [], rows = plan.rows[t.key] ?? [];
        const heads = [...t.columns.map((c) => c.label), ...extras.map((e) => e.label)];
        heads.forEach((h, i) => {
          const c = ws.getCell(row, i + 1);
          c.value = h;
          c.font = { bold: true, color: { argb: WHITE } };
          c.fill = fill(NAVY);
          c.alignment = { wrapText: true, vertical: "middle" };
        });
        ws.getRow(row).height = 32;
        const first = row + 1, count = Math.max(TABLE_ROWS, rows.length), last = row + count;
        const letters = new Map([...t.columns.map((c) => c.key), ...extras.map((e) => e.key)].map((k, i) => [k, ws.getColumn(i + 1).letter]));
        for (const [k, l] of letters) where.set(`${t.key}.${k}`, `${quote(ws.name)}!$${l}$${first}:$${l}$${last}`);
        for (let i = 0; i < count; i++) {
          const line = first + i, data: Row = rows[i] ?? {};
          t.columns.forEach((c, j) => {
            const cell = ws.getCell(line, j + 1);
            input(cell, c, data[c.key]);
            if (c.kind === "check" && !rows[i]) cell.value = null;
          });
          extras.forEach((e, j) => {
            const cell = ws.getCell(line, t.columns.length + j + 1);
            cell.border = border;
            cell.font = { bold: true };
            formula(cell, () => e.make((k) => `${letters.get(k)}${line}`), e.result(i), e.format);
          });
        }
        row = last + 1;
      }
      row++;
    }
    const totals = TOTALS[tab.id] ?? [];
    if (totals.length) {
      band(ws, row++, "Worked out for you", cols);
      for (const t of totals) {
        ws.getCell(row, 1).value = t.label;
        ws.getCell(row, 1).alignment = { wrapText: true, vertical: "top" };
        ws.getCell(row, 1).font = { bold: true };
        const cell = ws.getCell(row, 2);
        cell.font = { bold: true, color: { argb: NAVY } };
        cell.border = border;
        cell.alignment = { horizontal: "right" };
        formula(cell, t.make, t.result, t.format);
        where.set(t.key, `${quote(ws.name)}!$B$${row}`);
        row++;
      }
    }
  }

  freedomPath(wb, r);
  tracker(wb, r);
  fillSummary();
  later.forEach((f) => f());
  wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((cell) => { cell.font = { name: "Calibri", size: 11, ...cell.font }; })));
  return wb;

  function freedomPath(book: ExcelJS.Workbook, res: Results) {
    const ws = book.addWorksheet(FREEDOM_SHEET);
    [12, 24, 26, 12].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    title(ws, "Your path to freedom, year by year", "An estimate from your assumptions in the Freedom sheet. Returns are never guaranteed.", 4);
    header(ws, 4, ["End of year", "Your investments", "Freedom number then", "Free?"]);
    const first = 5, last = first + res.path.length - 1;
    res.path.forEach((p, i) => {
      const line = first + i;
      ws.getCell(line, 1).value = p.year;
      formula(ws.getCell(line, 2), () => (i === 0 ? at("invested") : `B${line - 1}*(1+${at("f_return")}/100)+12*${at("investing")}*(1+${at("f_step")}/100)^${i - 1}`), p.corpus, "inr");
      formula(ws.getCell(line, 3), () => (i === 0 ? at("freedomNumber") : `C${line - 1}*(1+${at("f_inflation")}/100)`), p.needed, "inr");
      formula(ws.getCell(line, 4), () => `IF(AND(C${line}>0,B${line}>=C${line}),"Yes","")`, p.needed > 0 && p.corpus >= p.needed ? "Yes" : "", "text");
      ws.getCell(line, 4).numFmt = "General";
      for (let c = 1; c <= 4; c++) ws.getCell(line, c).border = border;
    });
    where.set("path.year", `${quote(ws.name)}!$A$${first}:$A$${last}`);
    where.set("path.free", `${quote(ws.name)}!$D$${first}:$D$${last}`);
  }

  function header(ws: ExcelJS.Worksheet, row: number, labels: string[]) {
    labels.forEach((l, i) => {
      const c = ws.getCell(row, i + 1);
      c.value = l;
      c.font = { bold: true, color: { argb: WHITE } };
      c.fill = fill(NAVY);
      c.alignment = { wrapText: true, vertical: "middle", horizontal: i ? "center" : "left" };
    });
  }

  /** Month-by-month actuals against the budget, to use through the year. */
  function tracker(book: ExcelJS.Workbook, res: Results) {
    const ws = book.addWorksheet(TRACKER_SHEET);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    [16, ...Array(9).fill(15), 30].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    title(ws, `${PLAN_YEAR} monthly tracker`, "On the last day of each month, type what really happened in the cream cells. Plans come from your budget.", 11);
    ws.pageSetup.orientation = "landscape";
    const groups: [string, string, number][] = [["Income", "income", res.income], ["Spending and loans", "spend", res.needs + res.wants + res.emi + res.extra], ["Investing", "investing", res.investing]];
    header(ws, 4, ["Month", ...groups.flatMap(([g]) => [`${g}: plan`, `${g}: actual`, `${g}: difference`]), "What happened?"]);
    ws.getRow(4).height = 46;
    ws.views = [{ state: "frozen", ySplit: 4, xSplit: 1, showGridLines: false }];
    months.forEach((m, i) => {
      const line = 5 + i;
      ws.getCell(line, 1).value = `${m} ${PLAN_YEAR}`;
      groups.forEach(([, key, planned], g) => {
        const c = 2 + g * 3;
        const [a, b] = [ws.getColumn(c).letter, ws.getColumn(c + 1).letter];
        formula(ws.getCell(line, c), () => (key === "spend" ? `${at("needs")}+${at("wants")}+${at("loans")}` : at(key)), planned, "inr");
        ws.getCell(line, c + 1).fill = fill(INPUT);
        ws.getCell(line, c + 1).numFmt = INR;
        formula(ws.getCell(line, c + 2), () => `IF(${b}${line}="","",${b}${line}-${a}${line})`, "", "signed");
      });
      ws.getCell(line, 11).fill = fill(INPUT);
      for (let c = 1; c <= 11; c++) ws.getCell(line, c).border = border;
    });
    ws.getCell(17, 1).value = "Year";
    for (let c = 2; c <= 10; c++) {
      const l = ws.getColumn(c).letter, kind = (c - 2) % 3;
      const planned = groups[Math.floor((c - 2) / 3)][2];
      formula(ws.getCell(17, c), () => `SUM(${l}5:${l}16)`, kind === 0 ? planned * 12 : 0, kind === 2 ? "signed" : "inr");
    }
    for (let c = 1; c <= 11; c++) {
      ws.getCell(17, c).font = { bold: true };
      ws.getCell(17, c).border = { top: { style: "medium", color: { argb: NAVY } } };
    }
  }

  function fillSummary() {
    const ws = summary, cols = 4;
    [34, 24, 16, 62].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    title(ws, `My ${PLAN_YEAR} financial plan${memberName ? ` · ${memberName}` : ""}`, source ? "Your numbers update by themselves when you change a cream cell in the other sheets." : "A blank planner. Fill in the cream cells in each sheet and this page completes itself.", cols);
    let row = 4;
    band(ws, row++, "Where I stand", cols);
    const headline: [string, string, string | number | null, Format][] = [
      [`Income in ${REVIEW_YEAR}`, "in26", r.in26, "signed"], [`Savings rate in ${REVIEW_YEAR}`, "saveRate26", r.saveRate26, "pct"],
      ["Net worth", "netWorth", r.netWorth, "signed"], ["Total owed", "owed", r.owed, "inr"],
      [`Investing a month in ${PLAN_YEAR}`, "investing", r.investing, "inr"], ["My goals need, a month", "goalsNeed", r.goalsNeed, "inr"],
      ["My freedom number", "freedomNumber", r.freedomNumber, "inr"], ["Estimated freedom year", "freedomYear", r.freedomNumber <= 0 ? "" : (r.freedomYear ?? "Not within 50 years"), "num"],
    ];
    for (const [label, key, result, format] of headline) {
      ws.getCell(row, 1).value = label;
      const c = ws.getCell(row, 2);
      c.font = { bold: true, size: 12, color: { argb: NAVY } };
      c.alignment = { horizontal: "right" };
      formula(c, () => at(key), result, format);
      row++;
    }

    row++;
    band(ws, row++, "Health check", cols);
    header(ws, row++, ["Area", "Gap or level", "Status", "What good looks like"]);
    const checks = new Map(healthChecks(plan, r).map((c) => [c.key, c]));
    const WORD = { good: "Good", improve: "Improve", focus: "Focus", todo: "Fill in" } as const;
    // value cell, format, then "is there enough to judge", "good" and "improve" conditions. Same rules as healthChecks().
    const rules: { key: string; value: string; result: number | string | null; format: Format; ready: () => string; good: () => string; improve: () => string; note: string }[] = [
      { key: "budget", value: "spare", result: r.spare, format: "signed", ready: () => `AND(${at("income")}>0,${at("needs")}>0)`, good: () => `${at("spare")}>=0`, improve: () => "FALSE", note: "Income covers needs, wants, loans and investing" },
      { key: "debt", value: "costly", result: r.costly, format: "inr", ready: () => `OR(${at("owed")}>0,${at("owned")}>0)`, good: () => `${at("costly")}<=0`, improve: () => "FALSE", note: `Nothing owed at ${COSTLY_RATE}% interest or more` },
      { key: "emergency", value: "emergencyGap", result: r.emergencyGap, format: "inr", ready: () => `${at("emergencyNeed")}>0`, good: () => `${at("emergencyGap")}<=0`, improve: () => `${at("emergencyGap")}<=${at("emergencyNeed")}/2`, note: "Your chosen months of needs and EMIs, kept in cash or FDs" },
      { key: "life", value: "lifeGap", result: r.lifeGap, format: "inr", ready: () => `OR(${at("p_depend")}="No",AND(${at("p_depend")}="Yes",${at("lifeNeed")}>0))`, good: () => `${at("lifeGap")}<=0`, improve: () => `${at("lifeGap")}<=${at("lifeNeed")}/2`, note: "Your chosen years of income, plus all loans" },
      { key: "health", value: "healthGap", result: r.healthGap, format: "inr", ready: () => `${at("p_health_want")}<>""`, good: () => `${at("healthGap")}<=0`, improve: () => `${at("p_health")}<>""`, note: "The cover you decided your family needs" },
      { key: "invest", value: "investRate", result: r.investRate, format: "pct", ready: () => `${at("income")}>0`, good: () => `${at("investRate")}>=0.2`, improve: () => `${at("investRate")}>=0.1`, note: "20% of income or more" },
      { key: "goals", value: "goalsNeed", result: r.goalsNeed, format: "inr", ready: () => `${at("goalsReady")}>0`, good: () => `${at("goalsNeed")}<=${at("investing")}+0.5`, improve: () => `${at("goalsNeed")}<=${at("investing")}*1.5`, note: "Monthly need for goals is within your monthly investing" },
      { key: "mix", value: "mixDrift", result: r.mixDrift, format: "pct", ready: () => `AND(${at("invested")}>0,${at("mixTotal")}>0)`, good: () => `AND(ABS(${at("mixTotal")}-1)<=0.001,ROUND(${at("mixDrift")},6)<=0.1)`, improve: () => `OR(ABS(${at("mixTotal")}-1)>0.001,ROUND(${at("mixDrift")},6)<=0.2)`, note: "Target adds up to 100% and no part is over 10 points away" },
      { key: "paper", value: "paperwork", result: r.paperwork, format: "num", ready: () => `OR(${at("paperwork")}>0,${at("p_depend")}<>"",${at("p_have")}<>"",${at("p_cover")}<>"")`, good: () => `${at("paperwork")}=${PAPERWORK.length}`, improve: () => `${at("paperwork")}>=3`, note: `All ${PAPERWORK.length} items done` },
    ];
    const first = row;
    for (const rule of rules) {
      const c = checks.get(rule.key)!;
      ws.getCell(row, 1).value = c.label;
      formula(ws.getCell(row, 2), () => at(rule.value), rule.result, rule.format);
      ws.getCell(row, 2).alignment = { horizontal: "right" };
      formula(ws.getCell(row, 3), () => `IF(${rule.ready()},IF(${rule.good()},"Good",IF(${rule.improve()},"Improve","Focus")),"Fill in")`, WORD[c.status], "text");
      ws.getCell(row, 3).numFmt = "General";
      ws.getCell(row, 3).alignment = { horizontal: "center" };
      ws.getCell(row, 3).font = { bold: true };
      ws.getCell(row, 4).value = rule.note;
      ws.getCell(row, 4).font = { color: { argb: MUTED } };
      for (let i = 1; i <= cols; i++) ws.getCell(row, i).border = border;
      row++;
    }
    const status = `C${first}:C${row - 1}`;
    ws.addConditionalFormatting({
      ref: status,
      rules: (["Good", "Improve", "Focus"] as const).map((w, i) => ({
        type: "cellIs" as const, operator: "equal" as const, priority: i + 1, formulae: [`"${w}"`],
        style: { fill: { type: "pattern" as const, pattern: "solid" as const, bgColor: { argb: ["FFD1FAE5", "FFFBEFCF", "FFFFE4E6"][i] } } },
      })),
    });
    ws.getCell(row, 1).value = "Health score (out of 100)";
    ws.getCell(row, 1).font = { bold: true };
    ws.getCell(row, 2).font = { bold: true, size: 14, color: { argb: NAVY } };
    ws.getCell(row, 2).alignment = { horizontal: "right" };
    formula(ws.getCell(row, 2), () => `IF(ROWS(${status})-COUNTIF(${status},"Fill in")<3,"",ROUND(100*(COUNTIF(${status},"Good")+COUNTIF(${status},"Improve")/2)/(ROWS(${status})-COUNTIF(${status},"Fill in")),0))`, healthScore([...checks.values()]), "num");
    row += 2;

    band(ws, row++, `My ${PLAN_YEAR} focus`, cols);
    for (const [label, key] of [["My word", "a_word"], ["First focus", "a_1"], ["Second focus", "a_2"], ["Third focus", "a_3"], ["I will stop", "a_stop"], ["I will start", "a_start"], ["I will continue", "a_keep"], [`Lesson from ${REVIEW_YEAR}`, "r_lesson"], ["I will review this plan", "a_review"]]) {
      ws.getCell(row, 1).value = label;
      ws.getCell(row, 1).alignment = { vertical: "top" };
      ws.mergeCells(row, 2, row, cols);
      const v = String(plan.fields[key] ?? "");
      const c = ws.getCell(row, 2);
      formula(c, () => `IF(${at(key)}="","",${at(key)})`, v, "text");
      c.numFmt = "General";
      c.alignment = { wrapText: true, vertical: "top" };
      ws.getRow(row).height = Math.max(18, Math.ceil(v.length / 95) * 16);
      row++;
    }
    const urgent = byUrgency([...checks.values()]).filter((c) => c.action);
    if (urgent.length) {
      row++;
      band(ws, row++, "What needs attention first (when this file was downloaded)", cols);
      urgent.forEach((c, i) => {
        ws.getCell(row, 1).value = `${i + 1}. ${c.label}`;
        ws.mergeCells(row, 2, row, cols);
        ws.getCell(row, 2).value = c.detail;
        ws.getCell(row, 2).alignment = { wrapText: true, vertical: "top" };
        row++;
      });
    }
    row++;
    ws.mergeCells(row, 1, row, cols);
    ws.getCell(row, 1).value = DISCLAIMER;
    ws.getCell(row, 1).font = { italic: true, size: 9, color: { argb: MUTED } };
    ws.getCell(row, 1).alignment = { wrapText: true, vertical: "top" };
    ws.getRow(row).height = 30;
  }
}
