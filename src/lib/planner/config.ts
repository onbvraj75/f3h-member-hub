/**
 * The yearly planner: every tab, section and question lives here.
 * The screens and the Excel file are both built from this list, so a question added here shows up in both.
 * Keys are how answers are stored. Rename a label freely, but never rename or reuse a key.
 */
export const PLAN_YEAR = 2027;
export const REVIEW_YEAR = PLAN_YEAR - 1;

/** pick = one choice shown as buttons, chips = several, choice = one choice in a dropdown. */
export type FieldKind = "money" | "percent" | "number" | "slider" | "text" | "long" | "choice" | "pick" | "chips" | "rating" | "check";
export type Field = {
  key: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  placeholder?: string;
  options?: string[];
  /** A starting value the member can change. It does not count as an answer. */
  default?: number | string | boolean;
  max?: number;
  /** May be negative, such as a loss. */
  signed?: boolean;
  /** Shown only while another question has this answer. */
  when?: { key: string; is: string };
};
export type TableDef = { key: string; columns: Field[]; add: string; max: number };
export type Section = { id: string; title?: string; detail?: string; optional?: boolean; fields?: Field[]; table?: TableDef };
export type TabId = "today" | "review" | "mindset" | "money" | "goal" | "life" | "focus" | "plan";
export type Tab = { id: TabId; label: string; title: string; intro: string; sections: Section[] };

const money = (key: string, label: string, hint?: string): Field => ({ key, label, kind: "money", hint });
const percent = (key: string, label: string, hint?: string): Field => ({ key, label, kind: "percent", hint, max: 1000 });
const count = (key: string, label: string): Field => ({ key, label, kind: "number", max: 10000 });

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month: Field = { key: "month", label: "Month", kind: "choice", options: MONTHS };

export const HOW = { calc: "Work it out for me", know: "I know my return", first: `${REVIEW_YEAR} was my first year` } as const;

/** The F3H ways of working that members rate, then pick one of to master. */
export const SYSTEMS = [
  { key: "sys_rules", label: "Buy, add and sell rules" },
  { key: "sys_engine", label: "Six Engine scoring" },
  { key: "sys_size", label: "Position sizing" },
  { key: "sys_assets", label: "Asset allocation" },
  { key: "sys_stages", label: "Buying in stages" },
] as const;

/** Each question shows one trait. Options run from the weakest response (1) to the strongest (4). */
export const MINDSET = [
  {
    key: "mind_conviction", trait: "Conviction", question: "The market is down 12% and one of your stocks is down 20%. What did you do?",
    options: ["Sold straight away", "Asked friends or a group", "Held and hoped", "Checked my reason for buying, then decided"],
    guardrail: "Write two lines on why I am buying, before every buy.",
  },
  {
    key: "mind_patience", trait: "Patience", question: "A stock you own is up 45% and the business is doing well. What did you do?",
    options: ["Sold all of it", "Sold half to feel safe", "Held, but worried every day", "Held until my sell rule said so"],
    guardrail: "Sell a winner only when my sell rule says so, not because it is up.",
  },
  {
    key: "mind_discipline", trait: "Discipline", question: "A stock falls to the price where you had planned to exit. What did you do?",
    options: ["Bought more to lower my average", "Waited for it to recover", "Sold a small part", "Exited as planned"],
    guardrail: "Set my exit price on the day I buy, and act on it the day it is hit.",
  },
  {
    key: "mind_independence", trait: "Independence", question: `Where did most of your ${REVIEW_YEAR} buying ideas come from?`,
    options: ["Tips and groups", "News and social media", "Other people's ideas plus my own checks", "My own watchlist and Six Engine scoring"],
    guardrail: "Score every idea on the Six Engine model before I put money in.",
  },
  {
    key: "mind_calm", trait: "Calm", question: "How often did you check the value of your portfolio?",
    options: ["Many times a day", "Once a day", "A few times a week", "Only when I sat down to review"],
    guardrail: "Look at my portfolio value only at my review time.",
  },
] as const;

export const LIFE_AREAS = [
  { key: "life_wealth", label: "Wealth", placeholder: "e.g. Invest on the 5th of every month" },
  { key: "life_health", label: "Health", placeholder: "e.g. Walk 30 minutes a day" },
  { key: "life_family", label: "Relationships", placeholder: "e.g. Dinner together, no phones" },
  { key: "life_learning", label: "Learning", placeholder: "e.g. Read 10 pages a day" },
  { key: "life_spirit", label: "Spirituality", placeholder: "e.g. 15 quiet minutes each morning" },
  { key: "life_career", label: "Career or business", placeholder: "e.g. Finish one certification" },
  { key: "life_collab", label: "Collaboration", placeholder: "e.g. Study one company a month with a friend" },
  { key: "life_excellence", label: "Excellence", placeholder: "e.g. Keep my notes in one place" },
  { key: "life_giving", label: "Contribution", placeholder: "e.g. Teach one family about saving" },
] as const;

export type Review = { key: string; label: string; every: string; hours: number; times: number; months?: number[]; monthKey?: string; month?: string; meeting?: boolean };
/** Reviews offered in the Focus tab. `months` (0 = January) is where each lands in the calendar; weekly ones have none. */
export const REVIEWS: Review[] = [
  { key: "rv_satellite", label: "Short-term portfolio (STPF) review", every: "Every week, 1 hour", hours: 1, times: 52 },
  { key: "rv_journal", label: "Trading journal update", every: "Every week, 15 minutes", hours: 0.25, times: 52 },
  { key: "rv_core", label: "Long-term portfolio (LTPF) review", every: "Every month, 1 hour", hours: 1, times: 12, months: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { key: "rv_deep", label: "Six Engine deep review of my LTPF stocks", every: "Every quarter, 10 hours", hours: 10, times: 4, months: [1, 4, 7, 10] },
  { key: "rv_rebalance", label: "Re-score and rebalance", every: "Twice a year, 3 hours", hours: 3, times: 2, months: [0, 6] },
  { key: "rv_tax", label: "Tax planning", every: "Once a year, 2 hours", hours: 2, times: 1, monthKey: "rv_tax_month", month: "Mar" },
  { key: "rv_harvest", label: "Tax-loss harvesting", every: "Once a year, 1 hour", hours: 1, times: 1, monthKey: "rv_harvest_month", month: "Feb" },
  { key: "rv_meetings", label: "F3H Mission and Inner Circle Master Mind", every: "Every Saturday and Monday", hours: 0, times: 0, meeting: true },
];
export const CHECKIN_MONTHS = [2, 5, 8, 11];
export const CHECKINS = [
  { key: "ci_1", label: "End of March", months: 3 },
  { key: "ci_2", label: "End of June", months: 6 },
  { key: "ci_3", label: "End of September", months: 9 },
  { key: "ci_4", label: "End of December", months: 12 },
] as const;

export const OTHER_ASSETS = [
  { key: "ot_fixed", label: "Fixed income" }, { key: "ot_gold", label: "Gold" }, { key: "ot_property", label: "Real estate" }, { key: "ot_cash", label: "Cash" },
] as const;

export const TABS: Tab[] = [
  {
    id: "today", label: "Today", title: "Where are you today?", intro: "Keep your broker app open. You need only a few numbers.",
    sections: [
      { id: "you", fields: [{ key: "name", label: "First name", kind: "text" }, count("years", "Years in the stock market"), count("stocks", "Number of stocks you hold")] },
      {
        id: "equity", title: "Your equity portfolio",
        fields: [
          money("eq_now", "Value today", "Stocks and equity funds"),
          { key: "core", label: "Long-term portfolio (LTPF) share", kind: "slider", default: 60, max: 100, hint: "LTPF is what you hold for years. The rest is your short-term portfolio (STPF)." },
        ],
      },
      {
        id: "year", title: `How was ${REVIEW_YEAR}?`,
        fields: [
          { key: "how", label: "Your return", kind: "pick", options: Object.values(HOW), default: HOW.calc },
          { ...money("eq_start", `Value on 1 January ${REVIEW_YEAR}`), when: { key: "how", is: HOW.calc } },
          { ...money("eq_added", `Money added in ${REVIEW_YEAR}`, "New money minus withdrawals"), signed: true, when: { key: "how", is: HOW.calc } },
          { ...percent("known", `My return in ${REVIEW_YEAR} (%)`, "Use a minus sign for a loss"), signed: true, when: { key: "how", is: HOW.know } },
        ],
      },
      { id: "else", title: "What else do you own?", detail: "Optional. Leave out the home you live in.", optional: true, fields: OTHER_ASSETS.map((a) => money(a.key, a.label)) },
    ],
  },
  {
    id: "review", label: `${REVIEW_YEAR} review`, title: `What did ${REVIEW_YEAR} teach you?`, intro: `Be honest. Your answers here point to your one focus for ${PLAN_YEAR}.`,
    sections: [
      { id: "worked", fields: [{ key: "worked", label: "What went well?", kind: "chips", options: ["Held my winners", "Followed my rules", "Researched more deeply", "Cut losses early", "Invested every month", "Kept some cash ready"] }] },
      { id: "cost", fields: [{ key: "cost", label: "What lost you money?", kind: "chips", options: ["Sold winners too early", "Held losers too long", "Bought on tips", "Bought too little", "Bought too much of one stock", "Traded too often", "Stayed out of the market"] }] },
      { id: "lesson", fields: [money("mistake", "What did the biggest mistake cost?", "A rough figure is fine"), { key: "lesson", label: "Your lesson in one line", kind: "long", placeholder: "e.g. I sold a good business because of one bad week" }] },
      { id: "systems", title: "How well did you follow each F3H system?", detail: "1 means I don't use it. 5 means I follow it every time.", fields: SYSTEMS.map((s) => ({ key: s.key, label: s.label, kind: "rating" as const })) },
    ],
  },
  {
    id: "mindset", label: "Mindset", title: "How do you act under pressure?", intro: `Pick what you really did in ${REVIEW_YEAR}, not what you wish you had done.`,
    sections: MINDSET.map((m) => ({ id: m.key, fields: [{ key: m.key, label: m.question, kind: "pick" as const, options: [...m.options] }] })),
  },
  {
    id: "money", label: "Money flow", title: `Where will your money go in ${PLAN_YEAR}?`, intro: "Markets decide your returns. You decide how much you put in.",
    sections: [
      {
        id: "monthly",
        fields: [
          money("income", "Monthly income", "What reaches your bank"), money("expenses", "Monthly expenses", "Include EMIs"), money("invest", "Monthly investment in equity"),
          { key: "leak", label: "One money leak I will stop", kind: "long", hint: `Look through your ${REVIEW_YEAR} bank and card statements`, placeholder: "e.g. Subscriptions nobody uses" },
        ],
      },
      { id: "other", title: `What else will you put money into in ${PLAN_YEAR}?`, detail: "Optional. Totals for the whole year.", optional: true, fields: [money("yr_fixed", "Fixed income"), money("yr_gold", "Gold"), money("yr_property", "Real estate"), money("yr_self", "Myself: courses, books, coaching")] },
      {
        id: "spends", title: `Big spends in ${PLAN_YEAR}`, detail: "Holidays, school fees, insurance, weddings.", optional: true,
        table: { key: "spends", add: "Add a spend", max: 25, columns: [{ key: "what", label: "Spend", kind: "text", placeholder: "School fees" }, month, money("amount", "Amount")] },
      },
    ],
  },
  {
    id: "goal", label: "Goal", title: "What are you building?", intro: "Start with the life you want, then the number, then test it.",
    sections: [
      {
        id: "why",
        fields: [
          { key: "why", label: "What is this money for?", kind: "chips", options: ["Family financial freedom", "Children's education", "Our own home", "Early retirement", "Family security", "Starting something of my own", "Travel", "Giving back"] },
          { key: "life", label: "When I reach my goal, my life looks like this", kind: "long", placeholder: "e.g. Work is a choice, and Sundays belong to the family" },
        ],
      },
      { id: "number", title: "Your number", fields: [money("goal", "Equity portfolio I want"), { key: "goal_year", label: "By the end of", kind: "choice", options: Array.from({ length: 34 }, (_, i) => String(PLAN_YEAR + i)) }] },
      { id: "return", title: "The return you are planning on", detail: "What you expect each year, before tax. A lower number is a safer plan.", fields: [percent("ret_core", "Long-term portfolio, LTPF (% a year)"), percent("ret_sat", "Short-term portfolio, STPF (% a year)")] },
    ],
  },
  {
    id: "life", label: "Life areas", title: "One thing in each part of life", intro: "One line each. Skip any that can wait, then star the one that matters most.",
    sections: [
      { id: "areas", fields: [...LIFE_AREAS.map((a): Field => ({ key: a.key, label: a.label, kind: "text", placeholder: a.placeholder })), { key: "life_top", label: "Most important area", kind: "choice", options: LIFE_AREAS.map((a) => a.label) }] },
      { id: "letgo", title: "Make space", fields: [{ key: "letgo", label: "One thing I will let go of", kind: "long", hint: "A thing, a habit or a worry", placeholder: "e.g. Checking the phone before getting out of bed" }] },
      { id: "numbers", title: `My numbers for ${PLAN_YEAR}`, optional: true, fields: [count("n_books", "Books to read"), count("n_stocks", "LTPF stocks to study"), count("n_sectors", "New sectors to study"), { ...percent("charity", "Charity (% of income)"), max: 100 }] },
      {
        id: "dates", title: "Dates to block", detail: "Holidays, family functions, health check-ups, policy renewals. The day is optional.", optional: true,
        table: {
          key: "dates", add: "Add a date", max: 40,
          columns: [{ key: "what", label: "Event", kind: "text", placeholder: "Family trip" }, month, { key: "day", label: "Day", kind: "choice", options: Array.from({ length: 31 }, (_, i) => String(i + 1)) }, { key: "days", label: "Days", kind: "number", max: 366 }],
        },
      },
    ],
  },
  {
    id: "focus", label: "Focus", title: "What will you focus on as an investor?", intro: `One system and up to three rules. The rest can wait for ${PLAN_YEAR + 1}.`,
    sections: [
      { id: "system", fields: [{ key: "system", label: "The one F3H system I will master", kind: "pick", options: SYSTEMS.map((s) => s.label) }] },
      {
        id: "wont",
        fields: [
          { key: "wont", label: "Three things I will not do", hint: "Pick up to three.", kind: "chips", max: 3, options: ["Buy on tips", "Average down on a broken story", "Check my portfolio every day", "Buy stocks with borrowed money", "Buy without a written exit", "Hold more stocks than I can track"] },
          { key: "wont_own", label: "Or write your own", kind: "text" },
        ],
      },
      {
        id: "rhythm", title: "My review rhythm", optional: true,
        fields: REVIEWS.flatMap((r): Field[] => [
          { key: r.key, label: r.label, kind: "check", hint: r.every, default: true },
          ...(r.monthKey ? [{ key: r.monthKey, label: `${r.label}: month`, kind: "choice" as const, options: MONTHS, default: r.month }] : []),
        ]),
      },
      {
        id: "tasks", title: "My own repeating tasks", detail: "Optional. For example, a study group or portfolio notes.", optional: true,
        table: { key: "tasks", add: "Add a task", max: 15, columns: [{ key: "what", label: "Task", kind: "text", placeholder: "Study group" }, { key: "every", label: "How often", kind: "choice", options: ["Every week", "Every month", "Every quarter"], default: "Every week" }] },
      },
    ],
  },
  {
    id: "plan", label: "My plan", title: `Your ${PLAN_YEAR} on one page`, intro: "Read it at every review.",
    sections: [{ id: "checkin", title: "Quarterly check-in", detail: "Come back four times and enter what your equity portfolio is worth.", fields: CHECKINS.map((c) => money(c.key, c.label)) }],
  },
];

export const FIELDS = new Map(TABS.flatMap((t) => t.sections.flatMap((s) => s.fields ?? [])).map((f) => [f.key, f]));
export const TABLES = new Map(TABS.flatMap((t) => t.sections.flatMap((s) => (s.table ? [s.table] : []))).map((t) => [t.key, t]));

export const DISCLAIMER = "For education and self-planning only. Projections are simple arithmetic on the return you type in. They are not a forecast, a promise of returns or investment advice. Investments in securities are subject to market risk.";

// Excel only
export const CALENDAR_SHEET = `${PLAN_YEAR} calendar`;
export const TRACKER_SHEET = "Monthly tracker";
export const LISTS_SHEET = "Lists";
