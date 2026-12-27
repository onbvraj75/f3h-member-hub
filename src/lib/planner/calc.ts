// All planner maths. The Excel file repeats these sums as formulas; excel.test.ts keeps the two in step.
import { CHECKINS, FIELDS, HOW, LIFE_AREAS, MINDSET, MONTHS, OTHER_ASSETS, PLAN_YEAR, CHECKIN_MONTHS, REVIEW_YEAR, REVIEWS, SYSTEMS, TABLES, TABS, type Field, type TabId } from "./config";

export type Value = string | number | boolean | string[] | null;
export type Row = Record<string, Value>;
export type Plan = { fields: Record<string, Value>; rows: Record<string, Row[]> };
export const emptyPlan = (): Plan => ({ fields: {}, rows: {} });

const NUMERIC = new Set(["money", "percent", "number", "rating", "slider"]);

function clean(f: Field, v: unknown): Value | undefined {
  if (v === null) return null; // cleared on purpose, so a default does not come back
  if (NUMERIC.has(f.kind)) {
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > (f.max ?? 1e13) || (v < 0 && !f.signed)) return undefined;
    return f.kind === "rating" ? (v >= 1 && v <= 5 ? Math.round(v) : undefined) : v;
  }
  if (f.kind === "check") return typeof v === "boolean" ? v : undefined;
  if (f.kind === "chips") return Array.isArray(v) ? f.options!.filter((o) => v.includes(o)).slice(0, f.max) : undefined;
  if (typeof v !== "string") return undefined;
  if (f.kind === "choice" || f.kind === "pick") return f.options!.includes(v) ? v : undefined;
  return v.slice(0, f.kind === "long" ? 1500 : 200);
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

/** The answer, or the starting value when the member hasn't touched the question. */
export const valueOf = (f: Field, v: Value | undefined): Value => (v === undefined ? (f.default ?? null) : v);
export const answered = (v: Value | undefined) => v !== undefined && v !== null && v !== "" && v !== false && !(Array.isArray(v) && v.length === 0);
export const visible = (f: Field, plan: Plan) => !f.when || valueOf(FIELDS.get(f.when.key)!, plan.fields[f.when.key]) === f.when.is;

const monthly = (annual: number) => Math.pow(1 + annual, 1 / 12) - 1;
/** Value after some months, with money added at each month's end. */
export function grow(now: number, invest: number, annual: number, months: number): number {
  const r = monthly(annual), g = Math.pow(1 + r, months);
  return now * g + (Math.abs(r) < 1e-12 ? invest * months : (invest * (g - 1)) / r);
}

/** Yearly return that takes today's value plus monthly investing to the goal. 0 if saving alone gets there; null if nothing sensible does. */
export function returnNeeded(now: number, invest: number, goal: number, months: number): number | null {
  if (goal <= 0 || months <= 0 || (now <= 0 && invest <= 0)) return null;
  if (now + invest * months >= goal) return 0;
  let low = 0, high = 10;
  if (grow(now, invest, high, months) < goal) return null;
  for (let i = 0; i < 100; i++) {
    const mid = (low + high) / 2;
    if (grow(now, invest, mid, months) < goal) low = mid; else high = mid;
  }
  return high;
}

export const HIGH_RETURN = 0.2;
const LAST_YEAR = PLAN_YEAR + 60;

export function compute(plan: Plan) {
  const raw = (key: string) => valueOf(FIELDS.get(key)!, plan.fields[key]);
  const v = (key: string) => { const x = raw(key); return typeof x === "number" ? x : 0; };
  const has = (key: string) => answered(plan.fields[key]) || plan.fields[key] === 0;
  const rows = (key: string) => plan.rows[key] ?? [];
  const num = (x: Value | undefined) => (typeof x === "number" ? x : 0);

  // Today
  const now = v("eq_now"), core = v("core") / 100, how = raw("how");
  const start = v("eq_start"), added = v("eq_added");
  const gain = now - start - added;
  // Money added is treated as invested for half the year on average.
  const base = start + added / 2;
  const past = how === HOW.know ? (has("known") ? v("known") / 100 : null) : how === HOW.calc && has("eq_now") && start > 0 && base > 0 ? gain / base : null;
  const others = OTHER_ASSETS.map((a) => ({ label: a.label, value: v(a.key) }));
  const total = now + others.reduce((a, o) => a + o.value, 0);
  const split = [{ label: "Equity", value: now }, ...others].filter((x) => x.value > 0).map((x) => ({ ...x, share: x.value / total }));

  // Review and mindset
  const scores = SYSTEMS.map((s) => ({ label: s.label, score: v(s.key) })).filter((s) => s.score > 0);
  const lowScore = scores.length ? Math.min(...scores.map((s) => s.score)) : null;
  const lowest = scores.filter((s) => s.score === lowScore).map((s) => s.label);
  const traits = MINDSET.map((m) => ({ trait: m.trait as string, guardrail: m.guardrail as string, score: (m.options as readonly string[]).indexOf(String(plan.fields[m.key] ?? "")) + 1 }));
  const known = traits.every((t) => t.score > 0);
  const strongest = known ? traits.reduce((a, t) => (t.score > a.score ? t : a)) : null;
  const watch = known ? traits.reduce((a, t) => (t.score < a.score ? t : a)) : null;

  // Money flow, for the whole year
  const income = 12 * v("income"), expenses = 12 * v("expenses"), invest = v("invest"), equity = 12 * invest;
  const spends = rows("spends").reduce((a, s) => a + num(s.amount), 0);
  const otherIn = v("yr_fixed") + v("yr_gold") + v("yr_property") + v("yr_self");
  const charity = (income * v("charity")) / 100;
  const left = income - expenses - spends - equity - otherIn - charity;

  // Goal
  const goal = v("goal"), goalYear = Number(plan.fields.goal_year ?? 0) || null;
  const months = goalYear ? (goalYear - REVIEW_YEAR) * 12 : 0;
  const needed = returnNeeded(now, invest, goal, months);
  const planned = (core === 0 || has("ret_core")) && (core === 1 || has("ret_sat")) ? core * (v("ret_core") / 100) + (1 - core) * (v("ret_sat") / 100) : null;
  const reach = planned !== null && goal > 0 && months > 0 ? grow(now, invest, planned, months) : null;
  const gap = reach === null ? null : goal - reach;
  const extra = gap !== null && gap > 0 ? gap / grow(0, 1, planned!, months) : 0;
  let until: number | null = null;
  if (gap !== null && gap > 0) for (let y = goalYear! + 1; y <= LAST_YEAR && !until; y++) if (grow(now, invest, planned!, (y - REVIEW_YEAR) * 12) >= goal) until = y;
  const scenario = (label: string, rate: number) => ({ label, rate, value: grow(now, invest, rate, 12) });
  const scenarios = planned === null || (now <= 0 && invest <= 0) ? [] : [scenario("At your planned return", planned), scenario("At half of it", planned / 2), scenario("If the market goes nowhere", 0), scenario("In a bad year", -0.2)];
  const doubles = planned !== null && planned > HIGH_RETURN ? Math.LN2 / Math.log(1 + planned) : null;

  // Focus
  const reviews = REVIEWS.filter((r) => raw(r.key) === true).map((r) => ({ ...r, month: r.monthKey ? String(raw(r.monthKey) ?? r.month) : undefined }));
  const hours = reviews.reduce((a, r) => a + r.hours * r.times, 0);
  const wont = [...((plan.fields.wont as string[] | null | undefined) ?? []), String(plan.fields.wont_own ?? "").trim()].filter(Boolean);
  const areas = LIFE_AREAS.map((a) => ({ label: a.label as string, text: String(plan.fields[a.key] ?? "").trim() }));
  const top = areas.find((a) => a.label === plan.fields.life_top) ?? null;

  const checkins = CHECKINS.map((c) => ({ ...c, plan: planned === null || !has("eq_now") ? null : grow(now, invest, planned, c.months), actual: has(c.key) ? v(c.key) : null }));

  return {
    now, core, how, past, gain, added, total, split, scores, lowScore, lowest, traits, strongest, watch,
    income, expenses, invest, equity, spends, otherIn, charity, left, moneyReady: income > 0,
    goal, goalYear, months, needed, built: goal > 0 ? now / goal : null, planned, reach, gap, extra, until, scenarios, doubles,
    reviews, hours, wont, areas, top, checkins,
  };
}
export type Results = ReturnType<typeof compute>;

export const pct = (x: number | null) => (x === null ? "—" : `${x < -0.0005 ? "−" : ""}${Math.abs(Math.round(x * 1000) / 10)}%`);

/** ₹12.5 L, ₹3.2 Cr: easier to read than long figures. */
export function shortInr(x: number): string {
  const a = Math.abs(x), sign = Math.round(x) < 0 ? "−" : "";
  const f = (d: number, u: string) => `${sign}₹${(a / d).toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${u}`;
  return a >= 1e7 ? f(1e7, "Cr") : a >= 1e5 ? f(1e5, "L") : `${sign}₹${Math.round(a).toLocaleString("en-IN")}`;
}
export const pastText = (r: Results) => (r.how === HOW.first ? "First year" : pct(r.past));
export const goalText = (r: Results) => (r.goal > 0 ? `${shortInr(r.goal)}${r.goalYear ? ` by ${r.goalYear}` : ""}` : "—");

/** The one-page plan: a label and its lines. Shown on screen, copied as text. */
export function planLines(plan: Plan, r: Results = compute(plan)): { label: string; lines: string[] }[] {
  const t = (key: string) => String(plan.fields[key] ?? "").trim();
  const n = (key: string, one: string, many = one + "s") => (typeof plan.fields[key] === "number" && plan.fields[key] ? [`${plan.fields[key]} ${plan.fields[key] === 1 ? one : many}`] : []);
  const stocks = Number(plan.fields.stocks ?? 0);
  const why = (plan.fields.why as string[] | null | undefined) ?? [];
  return [
    { label: "Starting point", lines: r.now > 0 ? [`${shortInr(r.now)} in equity${stocks ? ` across ${stocks} stock${stocks === 1 ? "" : "s"}` : ""}`, ...(r.past !== null || r.how === HOW.first ? [`${REVIEW_YEAR} return: ${pastText(r)}`] : [])] : [] },
    { label: "Why", lines: [why.join(", "), t("life")] },
    { label: "Goal", lines: r.goal > 0 ? [goalText(r), ...(r.needed === null ? [] : [`Return needed: ${pct(r.needed)} a year`])] : [] },
    { label: "Planned return", lines: r.planned === null ? [] : [`${pct(r.planned)} a year (core ${pct(r.core)}, satellite ${pct(1 - r.core)})`] },
    { label: "Monthly investment", lines: r.invest > 0 ? [`${shortInr(r.invest)} a month, ${shortInr(r.equity)} in the year`] : [] },
    { label: `Lesson from ${REVIEW_YEAR}`, lines: [t("lesson")] },
    { label: "One system", lines: [t("system")] },
    { label: "Top life area", lines: r.top ? [r.top.text ? `${r.top.label}: ${r.top.text}` : r.top.label] : [] },
    { label: "Other areas", lines: r.areas.filter((a) => a.text && a !== r.top).map((a) => `${a.label}: ${a.text}`) },
    { label: "Let go of", lines: [t("letgo"), t("leak") && `Money leak: ${t("leak")}`] },
    { label: "Numbers", lines: [...n("n_books", "book"), ...n("n_stocks", "core stock studied", "core stocks studied"), ...n("n_sectors", "new sector studied", "new sectors studied"), ...(plan.fields.charity ? [`${plan.fields.charity}% of income to charity`] : [])] },
    { label: "I will not", lines: r.wont },
    { label: "My guardrail", lines: r.watch ? [r.watch.guardrail] : [] },
    { label: "Review rhythm", lines: [...r.reviews.map((x) => `${x.label}: ${x.every.toLowerCase().replace("saturday and monday", "Saturday and Monday")}${x.month ? `, in ${x.month}` : ""}`), ...tasks(plan).map((x) => `${x.what}: ${x.every.toLowerCase()}`)] },
  ].map((x) => ({ ...x, lines: x.lines.filter(Boolean) }));
}

export function planText(plan: Plan, name: string): string {
  return [`${name ? `${name}'s` : "My"} ${PLAN_YEAR} plan`, ...planLines(plan).filter((x) => x.lines.length).map((x) => `${x.label}\n${x.lines.join("\n")}`)].join("\n\n");
}

const tasks = (plan: Plan) => (plan.rows.tasks ?? []).filter((t) => answered(t.what)).map((t) => ({ what: String(t.what), every: String(t.every ?? "Every week") }));

/** What happens in each month, from reviews, blocked dates and big spends. */
export function calendar(plan: Plan, r: Results = compute(plan)): { month: string; reviews: string[]; dates: string[]; spends: string[] }[] {
  const own = tasks(plan);
  return MONTHS.map((month, i) => ({
    month,
    reviews: [
      ...r.reviews.filter((x) => x.months?.includes(i) || x.month === month).map((x) => x.label),
      ...own.filter((t) => t.every === "Every month" || (t.every === "Every quarter" && CHECKIN_MONTHS.includes(i))).map((t) => t.what),
      ...(CHECKIN_MONTHS.includes(i) ? ["Quarterly check-in"] : []),
    ],
    dates: (plan.rows.dates ?? []).filter((d) => answered(d.what) && d.month === month).sort((a, b) => Number(a.day ?? 99) - Number(b.day ?? 99))
      .map((d) => { const extra = [d.day && `${d.day} ${month}`, d.days && `${d.days} day${d.days === 1 ? "" : "s"}`].filter(Boolean).join(", "); return `${d.what}${extra ? ` (${extra})` : ""}`; }),
    spends: (plan.rows.spends ?? []).filter((s) => s.month === month && (answered(s.what) || s.amount)).map((s) => `${s.what || "Big spend"}${s.amount ? `: ${shortInr(Number(s.amount))}` : ""}`),
  }));
}
export const everyWeek = (plan: Plan, r: Results = compute(plan)) => [...r.reviews.filter((x) => x.times === 52 || x.meeting).map((x) => x.label), ...tasks(plan).filter((t) => t.every === "Every week").map((t) => t.what)];

/** What is still missing from the one-page plan, and where to fill it in. */
export function missing(plan: Plan, r: Results = compute(plan)): { label: string; tab: TabId }[] {
  const has = (key: string) => answered(plan.fields[key]);
  const list: [boolean, string, TabId][] = [
    [r.now > 0, "Portfolio value", "today"], [r.past !== null || r.how === HOW.first, `${REVIEW_YEAR} return`, "today"], [has("lesson"), `Lesson from ${REVIEW_YEAR}`, "review"],
    [r.watch !== null, "Mindset", "mindset"], [r.moneyReady && has("invest"), "Income and monthly investment", "money"], [r.goal > 0 && !!r.goalYear, "Goal and year", "goal"],
    [r.planned !== null, "Planned return", "goal"], [r.top !== null, "Top life area", "life"], [has("system"), "One system", "focus"], [r.wont.length > 0, "Things I will not do", "focus"],
  ];
  return list.filter(([ok]) => !ok).map(([, label, tab]) => ({ label, tab }));
}

/** True when every section that isn't optional has an answer. */
export function tabDone(plan: Plan, tab: TabId): boolean {
  if (tab === "plan") return missing(plan).length === 0;
  return TABS.find((t) => t.id === tab)!.sections.filter((s) => !s.optional).every((s) => s.fields!.some((f) => answered(plan.fields[f.key])));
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
