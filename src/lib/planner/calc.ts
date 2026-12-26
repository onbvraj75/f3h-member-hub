// All planner maths. The Excel file repeats these sums as formulas; excel.test.ts keeps the two in step.
import { ASSET_CLASSES, FIELDS, PAPERWORK, PLAN_YEAR, RATINGS, TABLES, TABS, type Field, type TabId } from "./config";

export type Value = string | number | boolean | null;
export type Row = Record<string, Value>;
export type Plan = { fields: Record<string, Value>; rows: Record<string, Row[]> };
export const emptyPlan = (): Plan => ({ fields: {}, rows: {} });

const LIMIT = { text: 200, long: 1500 } as const;
const NUMERIC = new Set(["money", "percent", "number", "rating"]);

function clean(f: Field, v: unknown): Value | undefined {
  if (v === null) return null; // cleared on purpose, so a default does not come back
  if (NUMERIC.has(f.kind)) {
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > (f.max ?? 1e13) || (v < 0 && !f.signed)) return undefined;
    return f.kind === "rating" ? (v >= 1 && v <= 5 ? Math.round(v) : undefined) : v;
  }
  if (f.kind === "check") return v === true;
  if (typeof v !== "string") return undefined;
  if (f.kind === "choice") return f.options!.includes(v) ? v : undefined;
  return v.slice(0, f.kind === "long" ? LIMIT.long : LIMIT.text);
}

/** Turns whatever was stored into a safe plan: unknown keys and wrong types are dropped. */
export function normalizePlan(raw: unknown): Plan {
  const plan = emptyPlan();
  const src = (raw && typeof raw === "object" ? raw : {}) as { fields?: Record<string, unknown>; rows?: Record<string, unknown> };
  for (const [key, f] of FIELDS) {
    const v = src.fields?.[key];
    const c = v === undefined ? undefined : clean(f, v);
    if (c !== undefined) plan.fields[key] = c;
  }
  for (const [key, t] of TABLES) {
    const rows = src.rows?.[key];
    if (!Array.isArray(rows)) continue;
    plan.rows[key] = rows.filter((r) => r && typeof r === "object").slice(0, t.max).map((r) => {
      const row: Row = {};
      for (const col of t.columns) {
        const c = r[col.key] === undefined ? undefined : clean(col, r[col.key]);
        if (c !== undefined) row[col.key] = c;
      }
      return row;
    });
  }
  return plan;
}

/** The answer, or the starting assumption when the member hasn't touched the question. */
export function valueOf(f: Field, v: Value | undefined): Value {
  return v === undefined ? (f.default ?? null) : v;
}
const n = (v: Value | undefined) => (typeof v === "number" ? v : 0);
export const answered = (v: Value | undefined) => v !== undefined && v !== null && v !== "" && v !== false;

export const goalMonths = (year: Value | undefined) => (year ? (Number(year) - PLAN_YEAR + 1) * 12 : 0);

/** Month-end investment needed so that today's savings plus the investments reach the target. */
export function monthlyNeeded(target: number, have: number, annualPct: number, months: number): number {
  if (months <= 0 || target <= 0) return 0;
  const r = Math.pow(1 + annualPct / 100, 1 / 12) - 1;
  if (Math.abs(r) < 1e-12) return Math.max(0, (target - have) / months);
  const g = Math.pow(1 + r, months);
  return Math.max(0, ((target - have * g) * r) / (g - 1));
}

/** Months to clear a loan. null when the payment doesn't cover the interest. */
export function monthsToClear(amount: number, annualPct: number, payment: number): number | null {
  if (amount <= 0) return 0;
  const r = annualPct / 1200;
  if (payment <= amount * r || payment <= 0) return null;
  return Math.ceil((r === 0 ? amount / payment : -Math.log(1 - (amount * r) / payment) / Math.log(1 + r)) - 1e-9);
}

export const COSTLY_RATE = 12;
export const FREEDOM_YEARS = 50;

export type FreedomPoint = { year: number; corpus: number; needed: number };

export function compute(plan: Plan) {
  const v = (key: string) => n(valueOf(FIELDS.get(key)!, plan.fields[key]));
  const sum = (...keys: string[]) => keys.reduce((a, k) => a + v(k), 0);
  const rows = (key: string) => plan.rows[key] ?? [];

  const in26 = sum("r_salary", "r_business", "r_invest_income", "r_gains", "r_other_in");
  const out26 = sum("r_household", "r_emi", "r_education", "r_medical", "r_lifestyle", "r_big");
  const left26 = in26 - out26;
  const saveRate26 = in26 > 0 ? left26 / in26 : null;
  const investRate26 = in26 > 0 ? v("r_invested") / in26 : null;

  const debts = rows("debts").map((d) => {
    const amount = n(d.amount), rate = n(d.rate), pay = n(d.emi) + n(d.extra);
    return { name: String(d.name ?? ""), amount, rate, emi: n(d.emi), extra: n(d.extra), months: monthsToClear(amount, rate, pay), interest: (amount * rate) / 100 };
  });
  const total = (key: "amount" | "emi" | "extra") => debts.reduce((a, d) => a + d[key], 0);
  const owed = total("amount"), emi = total("emi"), extra = total("extra");
  const costly = debts.filter((d) => d.rate >= COSTLY_RATE).reduce((a, d) => a + d.amount, 0);

  const invested = sum("as_cash", "as_stocks", "as_funds", "as_pf", "as_gold", "as_property", "as_other");
  const owned = invested + v("as_home");
  const netWorth = owned - owed;
  const nwChange = answered(plan.fields.nw_last) ? netWorth - v("nw_last") : null;

  const income = sum("b_salary", "b_business", "b_passive", "b_other_in");
  const needs = sum("b_housing", "b_household", "b_education", "b_medical", "b_transport", "b_family");
  const wants = v("b_lifestyle") + v("b_yearly") / 12;
  const investing = sum("b_sip", "b_stocks", "b_pf", "b_other_inv");
  const spare = income - needs - wants - emi - extra - investing;
  const investRate = income > 0 ? investing / income : null;
  const emiRate = income > 0 ? emi / income : null;

  const mix = ASSET_CLASSES.map((c) => ({
    key: c.key, label: c.label,
    now: invested > 0 ? sum(...c.assets) / invested : 0,
    target: v(`t_${c.key}`) / 100,
    move: (v(`t_${c.key}`) / 100) * invested - sum(...c.assets),
  }));
  const mixTotal = mix.reduce((a, m) => a + m.target, 0);
  const mixDrift = Math.max(...mix.map((m) => Math.abs(m.now - m.target)));

  const goals = rows("goals").map((g) => {
    const months = goalMonths(g.year);
    const ret = n(g.ret === undefined ? 10 : g.ret);
    return { name: String(g.name ?? ""), target: n(g.target), have: n(g.have), months, monthly: monthlyNeeded(n(g.target), n(g.have), ret, months) };
  });
  const goalsNeed = goals.reduce((a, g) => a + g.monthly, 0);
  const goalsReady = goals.filter((g) => g.target > 0 && g.months > 0).length;

  const emergencyNeed = v("p_months") * (needs + emi);
  const emergencyGap = Math.max(0, emergencyNeed - v("p_have"));
  const depends = plan.fields.p_depend !== "No";
  const lifeNeed = depends ? v("p_multiple") * 12 * (v("b_salary") + v("b_business")) + owed : 0;
  const lifeGap = Math.max(0, lifeNeed - v("p_cover"));
  const healthGap = Math.max(0, v("p_health_want") - v("p_health"));
  const paperwork = PAPERWORK.filter((p) => plan.fields[p.key] === true).length;

  const freedomSpend = v("f_spend") > 0 ? v("f_spend") : 12 * (needs + wants);
  const freedomNumber = freedomSpend * v("f_multiple");
  const freedomShare = freedomNumber > 0 ? invested / freedomNumber : null;
  // Money invested during a year is added at the year's end, so the estimate leans careful.
  const path: FreedomPoint[] = [{ year: PLAN_YEAR - 1, corpus: invested, needed: freedomNumber }];
  for (let i = 1; i <= FREEDOM_YEARS; i++) {
    path.push({
      year: PLAN_YEAR - 1 + i,
      corpus: path[i - 1].corpus * (1 + v("f_return") / 100) + 12 * investing * Math.pow(1 + v("f_step") / 100, i - 1),
      needed: freedomNumber * Math.pow(1 + v("f_inflation") / 100, i),
    });
  }
  const freedomYear = freedomNumber > 0 ? (path.find((p) => p.corpus >= p.needed)?.year ?? null) : null;

  const actions = rows("actions").filter((a) => answered(a.what));
  const lowRatings = RATINGS.map((r) => ({ label: r.label, score: v(r.key) })).filter((r) => r.score > 0 && r.score <= 3).sort((a, b) => a.score - b.score).slice(0, 2);

  return {
    in26, out26, left26, saveRate26, investRate26,
    debts, owed, emi, extra, costly, invested, owned, netWorth, nwChange,
    income, needs, wants, investing, spare, investRate, emiRate,
    mix, mixTotal, mixDrift, beat: answered(plan.fields.i_return) && answered(plan.fields.i_bench) ? v("i_return") - v("i_bench") : null,
    goals, goalsNeed, goalsReady,
    emergencyNeed, emergencyGap, lifeNeed, lifeGap, healthGap, paperwork, depends,
    freedomSpend, freedomNumber, freedomShare, freedomYear, path,
    actionsTotal: actions.length, actionsDone: actions.filter((a) => a.done === true).length,
    lowRatings,
  };
}
export type Results = ReturnType<typeof compute>;

export type Status = "good" | "improve" | "focus" | "todo";
export type Check = { key: string; label: string; tab: TabId; area: string; status: Status; detail: string; action?: string };

const rs = (x: number) => "₹" + Math.round(x).toLocaleString("en-IN");
const pc = (x: number) => `${Math.round(x * 100)}%`;

/** The health checks, most urgent first. They turn the answers into "what should I focus on?". */
export function healthChecks(plan: Plan, r: Results = compute(plan)): Check[] {
  const has = (key: string) => answered(plan.fields[key]);
  const out: Check[] = [];
  const add = (key: string, label: string, tab: TabId, area: string, ready: boolean, todo: string, judge: () => [Status, string, string?]) => {
    const [status, detail, action] = ready ? judge() : (["todo", todo] as [Status, string]);
    out.push({ key, label, tab, area, status, detail, action: status === "good" ? undefined : action });
  };

  add("budget", "Budget balances", "budget", "Spending", r.income > 0 && r.needs > 0, "Fill in your monthly income and needs.", () =>
    r.spare >= 0
      ? ["good", r.spare > 0 ? `${rs(r.spare)} a month is still free. Give it a job.` : "Every rupee has a job."]
      : ["focus", `Your plan spends ${rs(-r.spare)} a month more than you earn.`, `Close the ${rs(-r.spare)} monthly gap in my budget`]);
  add("debt", "Costly loans", "networth", "Loans", r.owed > 0 || r.owned > 0, "List what you own and owe.", () =>
    r.costly > 0
      ? ["focus", `${rs(r.costly)} is owed at ${COSTLY_RATE}% or more. Clearing it first is hard to beat.`, `Clear ${rs(r.costly)} of high-interest loans`]
      : ["good", r.owed > 0 ? `No loan costs ${COSTLY_RATE}% or more.` : "You have no loans."]);
  add("emergency", "Emergency fund", "protection", "Protection", r.emergencyNeed > 0, "Fill in your monthly needs in the budget.", () =>
    r.emergencyGap <= 0
      ? ["good", "Your emergency fund is ready."]
      : [r.emergencyGap <= r.emergencyNeed / 2 ? "improve" : "focus", `You need ${rs(r.emergencyNeed)} and are short by ${rs(r.emergencyGap)}.`, `Add ${rs(r.emergencyGap)} to my emergency fund`]);
  add("life", "Life cover", "protection", "Protection", has("p_depend") && (!r.depends || r.lifeNeed > 0), "Say who depends on you, and fill in your income.", () =>
    !r.depends
      ? ["good", "Nobody depends on your income right now."]
      : r.lifeGap <= 0
        ? ["good", "Your cover matches your income and loans."]
        : [r.lifeGap <= r.lifeNeed / 2 ? "improve" : "focus", `You need about ${rs(r.lifeNeed)} and are short by ${rs(r.lifeGap)}.`, `Get quotes for ${rs(r.lifeGap)} more life cover`]);
  add("health", "Health cover", "protection", "Protection", has("p_health_want"), "Decide how much health cover you want.", () =>
    r.healthGap <= 0
      ? ["good", "You have the health cover you want."]
      : [has("p_health") ? "improve" : "focus", `You are ${rs(r.healthGap)} short of the cover you want.`, `Raise family health cover by ${rs(r.healthGap)}`]);
  add("invest", "Investing rate", "budget", "Saving", r.income > 0, "Fill in your monthly income.", () => {
    const rate = r.investRate ?? 0;
    return rate >= 0.2
      ? ["good", `You plan to invest ${pc(rate)} of your income.`]
      : [rate >= 0.1 ? "improve" : "focus", `You plan to invest ${pc(rate)} of your income. 20% is a good first target.`, `Raise monthly investing by ${rs(r.income * 0.2 - r.investing)} to reach 20% of income`];
  });
  add("goals", "Goals are funded", "goals", "Goals", r.goalsReady > 0, "Add a goal with an amount and a year.", () =>
    r.goalsNeed <= r.investing + 0.5
      ? ["good", `Your goals need ${rs(r.goalsNeed)} a month and you plan to invest ${rs(r.investing)}.`]
      : [r.goalsNeed <= r.investing * 1.5 ? "improve" : "focus", `Your goals need ${rs(r.goalsNeed)} a month, ${rs(r.goalsNeed - r.investing)} more than you plan to invest.`, `Find ${rs(r.goalsNeed - r.investing)} more a month for my goals, or move a date`]);
  add("mix", "Investment mix", "investing", "Investing", r.invested > 0 && r.mixTotal > 0, "Set your target mix and fill in what you own.", () =>
    Math.abs(r.mixTotal - 1) > 0.001
      ? ["improve", `Your target mix adds up to ${pc(r.mixTotal)}. It should be 100%.`, "Fix my target mix so it adds up to 100%"]
      : r.mixDrift <= 0.1 + 1e-9
        ? ["good", "Your mix is close to your target."]
        : [r.mixDrift <= 0.2 + 1e-9 ? "improve" : "focus", `One part of your mix is ${Math.round(r.mixDrift * 100)} points away from your target.`, "Move my investments towards my target mix"]);
  add("paper", "Paperwork", "protection", "Protection", r.paperwork > 0 || has("p_depend") || has("p_have") || has("p_cover"), "Tick the paperwork that is already done.", () =>
    r.paperwork === PAPERWORK.length
      ? ["good", "Everything is in order."]
      : [r.paperwork >= 3 ? "improve" : "focus", `${r.paperwork} of ${PAPERWORK.length} done.`, "Finish nominees, will and the family account list"]);
  return out;
}

const ORDER: Record<Status, number> = { focus: 0, improve: 1, todo: 2, good: 3 };
/** Stable sort: within a status, the order above is already the order of urgency. */
export const byUrgency = (checks: Check[]) => [...checks].sort((a, b) => ORDER[a.status] - ORDER[b.status]);

/** Out of 100 over the checks that have enough answers. null until three can be judged. */
export function healthScore(checks: Check[]): number | null {
  const judged = checks.filter((c) => c.status !== "todo");
  if (judged.length < 3) return null;
  return Math.round((judged.reduce((a, c) => a + (c.status === "good" ? 1 : c.status === "improve" ? 0.5 : 0), 0) / judged.length) * 100);
}

/** Sections with at least one answer, for the tick marks on the tabs. */
export function progress(plan: Plan, tab: TabId): { done: number; total: number } {
  const sections = TABS.find((t) => t.id === tab)!.sections;
  const done = sections.filter((s) => (s.table ? (plan.rows[s.table.key] ?? []).some((row) => Object.values(row).some(answered)) : s.fields!.some((f) => answered(plan.fields[f.key])))).length;
  return { done, total: sections.length };
}

/** Reads amounts the way people type them: "1,20,000", "₹5L", "2.5 cr", "40k". undefined if it isn't a number. */
export function parseAmount(raw: string): number | null | undefined {
  const s = raw.toLowerCase().replace(/[₹,\s]/g, "").replace(/^rs\.?/, "").replace(/−/g, "-");
  if (s === "") return null;
  const m = /^(-?\d*\.?\d+|-?\d+\.)(k|l|lakhs?|lacs?|cr|crores?)?$/.exec(s);
  if (!m) return undefined;
  const unit = m[2]?.startsWith("k") ? 1e3 : m[2]?.startsWith("l") ? 1e5 : m[2]?.startsWith("c") ? 1e7 : 1;
  const value = Math.round(Number(m[1]) * unit * 100) / 100;
  return Math.abs(value) > 1e13 ? undefined : value;
}

/** ₹12.5 L, ₹3.2 Cr: easier to read than long figures. */
export function shortInr(x: number): string {
  const a = Math.abs(x), sign = x < 0 ? "−" : "";
  const f = (d: number, u: string) => `${sign}₹${(a / d).toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${u}`;
  return a >= 1e7 ? f(1e7, "Cr") : a >= 1e5 ? f(1e5, "L") : `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
}
