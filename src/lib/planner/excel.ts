// Builds the Excel copy of a plan. Results are live formulas, so the file keeps working after download.
// Each formula also carries the value worked out by calc.ts, for phone previews that don't calculate.
import ExcelJS from "exceljs";
import { calendar, compute, emptyPlan, everyWeek, valueOf, type Plan, type Row, type Value } from "./calc";
import { CALENDAR_SHEET, CHECKINS, DISCLAIMER, FIELDS, HOW, LIFE_AREAS, LISTS_SHEET, MINDSET, MONTHS, OTHER_ASSETS, PLAN_YEAR, REVIEW_YEAR, REVIEWS, SYSTEMS, TABS, TRACKER_SHEET, type Field, type TabId } from "./config";

const NAVY = "FF0B1B3F", GOLD = "FFE0A526", INPUT = "FFFDF8EC", LINE = "FFE2E8F0", MUTED = "FF64748B", WHITE = "FFFFFFFF";
// Lakh and crore grouping, for amounts that are never negative: some apps drop the minus sign with this format.
const INR = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"#,##0';
const INR_SIGNED = '"₹"#,##0;[Red]-"₹"#,##0';
const FORMATS = { inr: INR, signed: INR_SIGNED, pct: "0.0%", num: "0.##", text: "General" } as const;
type Format = keyof typeof FORMATS;
type Cell = ExcelJS.Cell;
type Result = string | number | null;
const TABLE_ROWS = 10; // blank rows to fill in, or more if the plan already has more
const COLS = 5;

const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const thin = { style: "thin" as const, color: { argb: LINE } };
const border: Partial<ExcelJS.Borders> = { top: thin, bottom: thin, left: thin, right: thin };
const quote = (s: string) => `'${s.replace(/'/g, "''")}'`;
const text = (s: string) => `"${s.replace(/"/g, '""')}"`;

export async function buildWorkbook(source: Plan | null, memberName = ""): Promise<ExcelJS.Workbook> {
  const plan = source ?? emptyPlan();
  const r = compute(plan);
  const wb = new ExcelJS.Workbook();
  wb.creator = "F3H Member Hub";
  wb.calcProperties.fullCalcOnLoad = true;

  /** Where each answer, table column and result ended up, e.g. at("income") → 'Money flow'!$B$5 */
  const where = new Map<string, string>();
  const at = (key: string) => {
    const a = where.get(key);
    if (!a) throw new Error(`No cell for ${key}`);
    return a;
  };
  // Formulas are written last, when every address is known.
  const later: (() => void)[] = [];
  const formula = (cell: Cell, make: () => string, result: Result, format: Format) => {
    cell.numFmt = FORMATS[format];
    later.push(() => { cell.value = { formula: make(), result: result ?? "" } as ExcelJS.CellFormulaValue; });
  };
  /** Joins the parts that aren't empty. Works in every Excel version, unlike TEXTJOIN. */
  const join = (parts: string[], sep: string) => (parts.length ? `MID(${parts.map((p) => `IF(${p}="","",${sep}&${p})`).join("&")},LEN(${sep})+1,5000)` : '""');
  const NEW_LINE = "CHAR(10)", COMMA = '", "';

  const front = wb.addWorksheet(TABS.at(-1)!.label, { properties: { tabColor: { argb: GOLD } } });
  const lists = wb.addWorksheet(LISTS_SHEET, { state: "hidden" });
  let listColumn = 0;
  const addList = (key: string, values: string[]) => {
    listColumn++;
    values.forEach((v, i) => (lists.getCell(i + 1, listColumn).value = v));
    const l = lists.getColumn(listColumn).letter;
    where.set(`list.${key}`, `${LISTS_SHEET}!$${l}$1:$${l}$${values.length}`);
  };
  MINDSET.forEach((m) => addList(m.key, [...m.options]));
  addList("guardrails", MINDSET.map((m) => m.guardrail));

  function title(ws: ExcelJS.Worksheet, heading: string, sub: string, cols = COLS) {
    ws.mergeCells(1, 1, 1, cols);
    ws.mergeCells(2, 1, 2, cols);
    const h = ws.getCell(1, 1), s = ws.getCell(2, 1);
    h.value = heading;
    h.font = { bold: true, size: 16, color: { argb: WHITE } };
    h.fill = fill(NAVY);
    h.alignment = { vertical: "middle", indent: 1 };
    ws.getRow(1).height = 30;
    s.value = sub;
    s.font = { italic: true, color: { argb: MUTED } };
    s.alignment = { wrapText: true, vertical: "middle", indent: 1 };
    ws.getRow(2).height = 32;
    ws.views = [{ state: "frozen", ySplit: 2, showGridLines: false }];
    ws.pageSetup = { orientation: "portrait", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }
  function band(ws: ExcelJS.Worksheet, row: number, label: string, cols = COLS) {
    for (let c = 1; c <= cols; c++) ws.getCell(row, c).fill = fill(GOLD);
    ws.getCell(row, 1).value = label;
    ws.getCell(row, 1).font = { bold: true, color: { argb: NAVY } };
  }
  function header(ws: ExcelJS.Worksheet, row: number, labels: string[]) {
    labels.forEach((l, i) => {
      const c = ws.getCell(row, i + 1);
      c.value = l;
      c.font = { bold: true, color: { argb: WHITE } };
      c.fill = fill(NAVY);
      c.alignment = { wrapText: true, vertical: "middle" };
    });
    ws.getRow(row).height = 32;
  }
  const isNumber = (f: Field) => ["money", "percent", "number", "slider", "rating"].includes(f.kind);
  const yesNo: ExcelJS.DataValidation = { type: "list", allowBlank: true, formulae: ['"Yes,No"'] };
  function box(cell: Cell, right: boolean) {
    cell.fill = fill(INPUT);
    cell.border = border;
    cell.alignment = { wrapText: true, vertical: "top", horizontal: right ? "right" : "left" };
  }
  function input(cell: Cell, f: Field, stored: Value | undefined) {
    const v = valueOf(f, stored);
    box(cell, isNumber(f));
    if (f.kind === "check") cell.value = v === true ? "Yes" : "No";
    // Years and days stay numbers so formulas can use them.
    else if (f.kind === "choice" && typeof v === "string" && /^\d+$/.test(v)) cell.value = Number(v);
    else if (v !== null) cell.value = v as string | number;
    if (f.kind === "money") cell.numFmt = f.signed ? INR_SIGNED : INR;
    if (f.kind === "percent" || f.kind === "slider") cell.numFmt = 'General"%"';
    if (f.kind === "check") cell.dataValidation = yesNo;
    if (f.kind === "rating") cell.dataValidation = { type: "whole", operator: "between", allowBlank: true, formulae: [1, 5], showErrorMessage: true, error: "Enter 1 to 5" };
    if (f.kind === "slider") cell.dataValidation = { type: "decimal", operator: "between", allowBlank: true, formulae: [0, 100], showErrorMessage: true, error: "Enter 0 to 100" };
    if (f.options) {
      if (/^\d+$/.test(f.options[0])) cell.dataValidation = { type: "whole", operator: "between", allowBlank: true, formulae: [Number(f.options[0]), Number(f.options.at(-1))], showErrorMessage: true, error: `Enter ${f.options[0]} to ${f.options.at(-1)}` };
      else {
        const key = f.options === MONTHS ? "months" : f.key;
        if (!where.has(`list.${key}`)) addList(key, f.options);
        cell.dataValidation = { type: "list", allowBlank: true, formulae: [at(`list.${key}`)] };
      }
    }
  }

  // Worked out for you, at the foot of each tab. `key` lets other formulas point at the answer.
  type Total = { key: string; label: string; format: Format; make: () => string; result: Result };
  const T = (key: string, label: string, format: Format, result: Result, make: () => string): Total => ({ key, label, format, result, make });
  const grow = (rate: string, months: string, now = at("eq_now"), invest = at("invest")) => `(${now}*(1+${rate})^(${months}/12)+IF(ABS(${rate})<0.000000001,${invest}*${months},${invest}*((1+${rate})^(${months}/12)-1)/((1+${rate})^(1/12)-1)))`;
  const mind = (i: number) => at(`score.${MINDSET[i].key}`);
  const scoreRange = () => `${mind(0)}:${mind(MINDSET.length - 1).split("!")[1]}`;
  const watchAt = () => `MATCH(MIN(${scoreRange()}),${scoreRange()},0)`;
  const ready = r.planned !== null;
  const near = (i: number) => (r.scenarios[i] ? r.scenarios[i].value : null);
  const TOTALS: Partial<Record<TabId, Total[]>> = {
    today: [
      T("past", `${REVIEW_YEAR} return`, "pct", r.how === HOW.first ? "First year" : r.past, () => `IF(${at("how")}=${text(HOW.first)},"First year",IF(${at("how")}=${text(HOW.know)},IF(${at("known")}="","",${at("known")}/100),IF(OR(${at("eq_now")}="",N(${at("eq_start")})<=0,${at("eq_start")}+${at("eq_added")}/2<=0),"",(${at("eq_now")}-${at("eq_start")}-${at("eq_added")})/(${at("eq_start")}+${at("eq_added")}/2))))`),
      T("total", "Everything you own", "inr", r.total, () => `SUM(${["eq_now", ...OTHER_ASSETS.map((a) => a.key)].map(at).join(",")})`),
      T("eqShare", "Equity share", "pct", r.total > 0 ? r.now / r.total : null, () => `IF(${at("total")}>0,${at("eq_now")}/${at("total")},"")`),
    ],
    review: [T("lowest", "Lowest rated system", "text", r.lowest.join(", "), () => join(SYSTEMS.map((s) => `IF(AND(${at(s.key)}<>"",${at(s.key)}=MIN(${SYSTEMS.map((x) => at(x.key)).join(",")})),${text(s.label)},"")`), COMMA))],
    mindset: [
      ...r.traits.map((t, i) => T(`score.${MINDSET[i].key}`, `${t.trait} (out of 4)`, "num", t.score || null, () => `IF(${at(MINDSET[i].key)}="","",MATCH(${at(MINDSET[i].key)},${at(`list.${MINDSET[i].key}`)},0))`)),
      T("strongest", "Strongest", "text", r.strongest?.trait ?? null, () => `IF(COUNT(${scoreRange()})<${MINDSET.length},"",CHOOSE(MATCH(MAX(${scoreRange()}),${scoreRange()},0),${MINDSET.map((m) => text(m.trait)).join(",")}))`),
      T("watch", "Watch", "text", r.watch?.trait ?? null, () => `IF(COUNT(${scoreRange()})<${MINDSET.length},"",CHOOSE(${watchAt()},${MINDSET.map((m) => text(m.trait)).join(",")}))`),
      T("guardrail", `My guardrail for ${PLAN_YEAR}`, "text", r.watch?.guardrail ?? null, () => `IF(COUNT(${scoreRange()})<${MINDSET.length},"",INDEX(${at("list.guardrails")},${watchAt()}))`),
    ],
    money: [
      T("yIncome", "Income in the year", "inr", r.income, () => `12*${at("income")}`),
      T("yExpenses", "Expenses", "inr", r.expenses, () => `12*${at("expenses")}`),
      T("ySpends", "Big spends", "inr", r.spends, () => `SUM(${at("spends.amount")})`),
      T("yEquity", "Into equity", "inr", r.equity, () => `12*${at("invest")}`),
      T("yOther", "Into other areas", "inr", r.otherIn, () => `SUM(${["yr_fixed", "yr_gold", "yr_property", "yr_self"].map(at).join(",")})`),
      T("yCharity", "Charity", "inr", r.charity, () => `${at("yIncome")}*${at("charity")}/100`),
      T("left", "Left over (or short)", "signed", r.left, () => `${at("yIncome")}-${at("yExpenses")}-${at("ySpends")}-${at("yEquity")}-${at("yOther")}-${at("yCharity")}`),
    ],
    goal: [
      T("months", `Months from January ${PLAN_YEAR}`, "num", r.months || null, () => `IF(${at("goal_year")}="","",(${at("goal_year")}-${REVIEW_YEAR})*12)`),
      T("needed", "Return needed, a year", "pct", r.needed, () => { const m = `N(${at("months")})`, reach = `${at("eq_now")}+${at("invest")}*${m}`; return `IF(OR(N(${at("goal")})<=0,${m}<=0,${at("eq_now")}+${at("invest")}<=0),"",IF(${reach}>=${at("goal")},0,IF(${grow("10", m)}<${at("goal")},"",IFERROR((1+RATE(${m},-${at("invest")},-${at("eq_now")},${at("goal")}))^12-1,""))))`; }),
      T("built", "Share of the goal already built", "pct", r.built, () => `IF(${at("goal")}>0,${at("eq_now")}/${at("goal")},"")`),
      T("planned", "Your planned return, a year", "pct", r.planned, () => `IF(OR(AND(N(${at("core")})>0,${at("ret_core")}=""),AND(N(${at("core")})<100,${at("ret_sat")}="")),"",${at("core")}/100*${at("ret_core")}/100+(1-${at("core")}/100)*${at("ret_sat")}/100)`),
      T("reach", "What your plan reaches by then", "inr", r.reach, () => `IF(OR(${at("planned")}="",N(${at("goal")})<=0,N(${at("months")})<=0),"",${grow(`N(${at("planned")})`, `N(${at("months")})`)})`),
      T("gap", "Short of the goal by", "inr", r.gap === null ? null : Math.max(0, r.gap), () => `IF(${at("reach")}="","",MAX(0,${at("goal")}-${at("reach")}))`),
      T("extra", "Extra a month to close the gap", "inr", r.gap === null ? null : r.extra, () => `IF(${at("reach")}="","",${at("gap")}/${grow(`N(${at("planned")})`, `N(${at("months")})`, "0", "1")})`),
      ...["At your planned return", "At half of it", "If the market goes nowhere", "In a bad year (−20%)"].map((label, i) => T(`end${i}`, `December ${PLAN_YEAR}: ${label.toLowerCase()}`, "inr", near(i), () => `IF(OR(${at("planned")}="",${at("eq_now")}+${at("invest")}<=0),"",${grow([`N(${at("planned")})`, `(N(${at("planned")})/2)`, "0", "(-0.2)"][i], "12")})`)),
    ],
    focus: [T("hours", "Review hours in the year", "num", r.hours, () => REVIEWS.filter((x) => x.hours).map((x) => `(${at(x.key)}="Yes")*${x.hours * x.times}`).join("+"))],
  };

  for (const tab of TABS) {
    if (tab.id === "plan") continue;
    const ws = wb.addWorksheet(tab.label);
    [46, 26, 22, 18, 18].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    title(ws, tab.title, `${tab.intro} Fill in the cream cells.`);
    let row = 4;
    for (const s of tab.sections) {
      if (s.title) band(ws, row++, s.title);
      if (s.detail) {
        ws.mergeCells(row, 1, row, COLS);
        ws.getCell(row, 1).value = s.detail;
        ws.getCell(row, 1).font = { italic: true, size: 10, color: { argb: MUTED } };
        ws.getCell(row, 1).alignment = { wrapText: true, vertical: "top" };
        row++;
      }
      for (const f of s.fields ?? []) {
        if (f.kind === "chips") {
          ws.getCell(row, 1).value = `${f.label} (choose Yes or No)`;
          ws.getCell(row++, 1).font = { bold: true };
          const picked = (plan.fields[f.key] as string[] | null | undefined) ?? [], first = row;
          for (const o of f.options!) {
            ws.getCell(row, 1).value = o;
            ws.getCell(row, 1).alignment = { indent: 1 };
            box(ws.getCell(row, 2), false);
            ws.getCell(row, 2).value = picked.includes(o) ? "Yes" : "No";
            ws.getCell(row, 2).dataValidation = yesNo;
            row++;
          }
          where.set(f.key, `${quote(ws.name)}!${first}`); // first row; see chosen()
          continue;
        }
        const label = ws.getCell(row, 1), cell = ws.getCell(row, 2);
        label.value = f.label;
        label.alignment = { wrapText: true, vertical: "top" };
        input(cell, f, plan.fields[f.key]);
        const wide = !isNumber(f) && f.kind !== "check" && f.options !== MONTHS;
        const answer = String(cell.value ?? "");
        const lines = Math.max(f.kind === "long" ? 2 : 1, Math.ceil(f.label.length / 44), wide ? Math.ceil(answer.length / 78) + (answer.match(/\n/g)?.length ?? 0) : 1);
        ws.getRow(row).height = Math.min(400, lines * 16);
        const note = f.kind === "rating" ? "1 to 5" : (f.hint ?? (f.when ? `Only if you chose "${f.when.is}"` : undefined));
        if (wide) ws.mergeCells(row, 2, row, COLS);
        else if (note) {
          ws.mergeCells(row, 3, row, COLS);
          ws.getCell(row, 3).value = note;
          ws.getCell(row, 3).font = { italic: true, size: 9, color: { argb: MUTED } };
          ws.getCell(row, 3).alignment = { vertical: "top", indent: 1 };
        }
        where.set(f.key, `${quote(ws.name)}!$B$${row}`);
        row++;
      }
      if (s.table) {
        const t = s.table, data = plan.rows[t.key] ?? [], lines = Math.max(TABLE_ROWS, data.length);
        header(ws, row, t.columns.map((c) => c.label));
        t.columns.forEach((c, j) => { const l = ws.getColumn(j + 1).letter; where.set(`${t.key}.${c.key}`, `${quote(ws.name)}!$${l}$${row + 1}:$${l}$${row + lines}`); });
        for (let i = 0; i < lines; i++) {
          row++;
          const filled: Row = data[i] ?? {};
          t.columns.forEach((c, j) => {
            input(ws.getCell(row, j + 1), c, filled[c.key]);
            if (!data[i]) ws.getCell(row, j + 1).value = null; // no starting value in an unused row
          });
        }
        row++;
      }
      row++;
    }
    const totals = TOTALS[tab.id] ?? [];
    if (totals.length) band(ws, row++, "Worked out for you");
    for (const t of totals) {
      ws.getCell(row, 1).value = t.label;
      ws.getCell(row, 1).font = { bold: true };
      const cell = ws.getCell(row, 2);
      if (t.format === "text") ws.mergeCells(row, 2, row, COLS);
      cell.font = { bold: true, color: { argb: NAVY } };
      cell.border = border;
      cell.alignment = { horizontal: t.format === "text" ? "left" : "right", wrapText: true, vertical: "top" };
      formula(cell, t.make, t.result, t.format);
      where.set(t.key, `${quote(ws.name)}!$B$${row}`);
      row++;
    }
  }

  /** The "Yes" options of a chips question, joined with commas. */
  function chosen(key: string): string[] {
    const [sheet, row] = at(key).split("!");
    return FIELDS.get(key)!.options!.map((_, i) => `IF(${sheet}!$B$${Number(row) + i}="Yes",${sheet}!$A$${Number(row) + i},"")`);
  }

  calendarSheet();
  trackerSheet();
  frontPage();
  later.forEach((f) => f());
  wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((cell) => { cell.font = { name: "Calibri", size: 11, ...cell.font }; })));
  return wb;

  function calendarSheet() {
    const ws = wb.addWorksheet(CALENDAR_SHEET);
    [12, 42, 42, 42].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    const weekly = everyWeek(plan, r);
    title(ws, `My ${PLAN_YEAR} calendar`, `Made from your answers on the day you downloaded this file.${weekly.length ? ` Every week: ${weekly.join(", ")}.` : ""}`, 4);
    header(ws, 4, ["Month", "Reviews", "Dates to block", "Big spends"]);
    calendar(plan, r).forEach((m, i) => {
      const line = 5 + i;
      [m.month, m.reviews.join("\n"), m.dates.join("\n"), m.spends.join("\n")].forEach((v, c) => {
        const cell = ws.getCell(line, c + 1);
        cell.value = v || null;
        cell.border = border;
        cell.alignment = { wrapText: true, vertical: "top" };
      });
      ws.getCell(line, 1).font = { bold: true };
      ws.getRow(line).height = Math.max(1, m.reviews.length, m.dates.length, m.spends.length) * 16 + 4;
    });
  }

  /** Month-by-month actuals against the plan, to use through the year. */
  function trackerSheet() {
    const ws = wb.addWorksheet(TRACKER_SHEET);
    [12, 20, 20, 18, 18, 18, 18, 34].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    title(ws, `${PLAN_YEAR} monthly tracker`, "On the last day of each month, fill in the cream cells. The plan columns come from your answers.", 8);
    ws.pageSetup.orientation = "landscape";
    header(ws, 4, ["Month", "Portfolio: on plan", "Portfolio: actual", "Ahead (or behind)", "Investment: plan", "Investment: actual", "Big spends planned", "What happened?"]);
    ws.views = [{ state: "frozen", ySplit: 4, xSplit: 1, showGridLines: false }];
    const spendIn = (month: string) => (plan.rows.spends ?? []).filter((s) => s.month === month).reduce((a, s) => a + (typeof s.amount === "number" ? s.amount : 0), 0);
    MONTHS.forEach((m, i) => {
      const line = 5 + i;
      ws.getCell(line, 1).value = m;
      const onPlan = ready && plan.fields.eq_now != null ? r.now * Math.pow(1 + r.planned!, (i + 1) / 12) + r.invest * (Math.abs(r.planned!) < 1e-9 ? i + 1 : (Math.pow(1 + r.planned!, (i + 1) / 12) - 1) / (Math.pow(1 + r.planned!, 1 / 12) - 1)) : null;
      formula(ws.getCell(line, 2), () => `IF(OR(${at("planned")}="",${at("eq_now")}=""),"",${grow(`N(${at("planned")})`, String(i + 1))})`, onPlan, "inr");
      const quarter = CHECKINS.find((c) => c.months === i + 1);
      const seen = quarter ? plan.fields[quarter.key] : null;
      if (typeof seen === "number") ws.getCell(line, 3).value = seen;
      formula(ws.getCell(line, 4), () => `IF(OR(C${line}="",B${line}=""),"",C${line}-B${line})`, typeof seen === "number" && onPlan !== null ? seen - onPlan : null, "signed");
      formula(ws.getCell(line, 5), () => `N(${at("invest")})`, r.invest, "inr");
      formula(ws.getCell(line, 7), () => `SUMIF(${at("spends.month")},A${line},${at("spends.amount")})`, spendIn(m), "inr");
      for (let c = 1; c <= 8; c++) ws.getCell(line, c).border = border;
      for (const c of [3, 6, 8]) { ws.getCell(line, c).fill = fill(INPUT); if (c < 8) ws.getCell(line, c).numFmt = INR; }
    });
    ws.getCell(17, 1).value = "Year";
    formula(ws.getCell(17, 5), () => "SUM(E5:E16)", r.equity, "inr");
    formula(ws.getCell(17, 6), () => "SUM(F5:F16)", 0, "inr");
    formula(ws.getCell(17, 7), () => "SUM(G5:G16)", MONTHS.reduce((a, m) => a + spendIn(m), 0), "inr");
    for (let c = 1; c <= 8; c++) {
      ws.getCell(17, c).font = { bold: true };
      ws.getCell(17, c).border = { top: { style: "medium", color: { argb: NAVY } } };
    }
  }

  /** The one-page plan. Every line is a formula, so it follows changes in the other sheets. */
  function frontPage() {
    const ws = front;
    [30, 28, 28, 28].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    title(ws, `${memberName ? `${memberName}: my` : "My"} ${PLAN_YEAR} on one page`, source ? "Read it at every review. It updates when you change a cream cell in the other sheets." : "A blank planner. Fill in the cream cells in each sheet and this page completes itself.", 4);
    header(ws, 4, ["Portfolio today", `${REVIEW_YEAR} return`, "My goal", "Return needed a year"]);
    const tiles: [() => string, Result, Format][] = [
      [() => `IF(${at("eq_now")}="","",${at("eq_now")})`, typeof plan.fields.eq_now === "number" ? r.now : null, "inr"],
      [() => at("past"), r.how === HOW.first ? "First year" : r.past, "pct"],
      [() => `IF(${at("goal")}="","",${at("goal")})`, typeof plan.fields.goal === "number" ? r.goal : null, "inr"],
      [() => at("needed"), r.needed, "pct"],
    ];
    tiles.forEach(([make, result, format], i) => {
      const c = ws.getCell(5, i + 1);
      formula(c, make, result, format);
      c.font = { bold: true, size: 14, color: { argb: NAVY } };
      c.alignment = { horizontal: "left", vertical: "middle" };
      c.border = border;
    });
    ws.getRow(5).height = 28;

    const s = (key: string) => String(plan.fields[key] ?? "");
    const own = (key: string) => `IF(${at(key)}="","",${at(key)})`;
    const list = (key: string) => (plan.fields[key] as string[] | null | undefined) ?? [];
    const others = r.areas.map((a, i) => ({ ...a, key: LIFE_AREAS[i].key }));
    const rows: [string, () => string, Result, Format][] = [
      ["Goal year", () => own("goal_year"), r.goalYear, "num"],
      ["Planned return a year", () => at("planned"), r.planned, "pct"],
      ["Monthly investment", () => own("invest"), typeof plan.fields.invest === "number" ? r.invest : null, "inr"],
      ["Left over (or short) this year", () => at("left"), r.left, "signed"],
      ["Why", () => join([join(chosen("why"), COMMA), at("life")], NEW_LINE), [list("why").join(", "), s("life")].filter(Boolean).join("\n"), "text"],
      [`Lesson from ${REVIEW_YEAR}`, () => own("lesson"), s("lesson"), "text"],
      ["What went well", () => join(chosen("worked"), COMMA), list("worked").join(", "), "text"],
      ["What lost me money", () => join(chosen("cost"), COMMA), list("cost").join(", "), "text"],
      ["One system", () => own("system"), s("system"), "text"],
      ["I will not", () => join([...chosen("wont"), at("wont_own")], NEW_LINE), [...list("wont"), s("wont_own")].filter(Boolean).join("\n"), "text"],
      ["My guardrail", () => at("guardrail"), r.watch?.guardrail ?? null, "text"],
      ["Top life area", () => own("life_top"), s("life_top"), "text"],
      ["One thing in each area", () => join(others.map((a) => `IF(${at(a.key)}="","",${text(`${a.label}: `)}&${at(a.key)})`), NEW_LINE), others.filter((a) => s(a.key)).map((a) => `${a.label}: ${s(a.key)}`).join("\n"), "text"],
      ["Let go of", () => own("letgo"), s("letgo"), "text"],
      ["Money leak to stop", () => own("leak"), s("leak"), "text"],
      ["Books to read", () => own("n_books"), plan.fields.n_books as Result, "num"],
      ["LTPF stocks to study", () => own("n_stocks"), plan.fields.n_stocks as Result, "num"],
      ["New sectors to study", () => own("n_sectors"), plan.fields.n_sectors as Result, "num"],
      ["Charity (% of income)", () => own("charity"), plan.fields.charity as Result, "num"],
      ["Review rhythm", () => join(REVIEWS.map((x) => `IF(${at(x.key)}="Yes",${text(`${x.label}: ${x.every}`)}${x.monthKey ? `&", in "&${at(x.monthKey)}` : ""},"")`), NEW_LINE), r.reviews.map((x) => `${x.label}: ${x.every}${x.month ? `, in ${x.month}` : ""}`).join("\n"), "text"],
    ];
    let row = 7;
    band(ws, row++, "My plan", 4);
    for (const [label, make, result, format] of rows) {
      ws.getCell(row, 1).value = label;
      ws.getCell(row, 1).font = { color: { argb: MUTED } };
      ws.getCell(row, 1).alignment = { wrapText: true, vertical: "top" };
      ws.mergeCells(row, 2, row, 4);
      const c = ws.getCell(row, 2);
      c.font = { bold: format !== "text", color: { argb: NAVY } };
      c.alignment = { wrapText: true, vertical: "top", horizontal: "left" };
      formula(c, make, result, format);
      const shown = String(result ?? "").split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(l.length / 78)), 0);
      ws.getRow(row).height = Math.min(400, Math.max(1, shown) * 16 + 4);
      for (let i = 1; i <= 4; i++) ws.getCell(row, i).border = { bottom: thin };
      row++;
    }
    row++;
    ws.mergeCells(row, 1, row, 4);
    ws.getCell(row, 1).value = DISCLAIMER;
    ws.getCell(row, 1).font = { italic: true, size: 9, color: { argb: MUTED } };
    ws.getCell(row, 1).alignment = { wrapText: true, vertical: "top" };
    ws.getRow(row).height = 40;
  }
}
