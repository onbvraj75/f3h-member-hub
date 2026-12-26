/**
 * The yearly planner: every tab, section and question lives here.
 * The screens and the Excel file are both built from this list, so a question added here shows up in both.
 * Keys are how answers are stored. Rename a label freely, but never rename or reuse a key.
 */
export const PLAN_YEAR = 2027;
export const REVIEW_YEAR = PLAN_YEAR - 1;

export type FieldKind = "money" | "percent" | "number" | "text" | "long" | "choice" | "rating" | "check";
export type Field = {
  key: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  placeholder?: string;
  options?: string[];
  /** A starting assumption the member can change. It does not count as an answer. */
  default?: number | string;
  max?: number;
  /** May be negative, such as a loss. */
  signed?: boolean;
};
export type TableDef = { key: string; columns: Field[]; add: string; empty: string; max: number };
export type Section = { id: string; title: string; detail?: string; fields?: Field[]; table?: TableDef };
export type TabId = "review" | "networth" | "budget" | "investing" | "goals" | "protection" | "freedom" | "action" | "summary";
export type Tab = { id: TabId; label: string; title: string; intro: string; sections: Section[] };

const money = (key: string, label: string, hint?: string): Field => ({ key, label, kind: "money", hint });
const long = (key: string, label: string, placeholder?: string): Field => ({ key, label, kind: "long", placeholder });
const text = (key: string, label: string, placeholder?: string): Field => ({ key, label, kind: "text", placeholder });
const check = (key: string, label: string, hint?: string): Field => ({ key, label, kind: "check", hint });
const rating = (key: string, label: string): Field => ({ key, label, kind: "rating" });
const percent = (key: string, label: string, def?: number, hint?: string): Field => ({ key, label, kind: "percent", default: def, hint, max: 1000 });

/** What a portfolio is split into. `assets` are the net worth lines that belong to each class. */
export const ASSET_CLASSES = [
  { key: "equity", label: "Stocks and equity funds", assets: ["as_stocks", "as_funds"] },
  { key: "fixed", label: "Bank, FD, PF and debt", assets: ["as_cash", "as_pf"] },
  { key: "gold", label: "Gold and silver", assets: ["as_gold"] },
  { key: "property", label: "Property (not your home)", assets: ["as_property"] },
  { key: "other", label: "Anything else", assets: ["as_other"] },
] as const;

export const RATINGS = [
  { key: "rt_earn", label: "Growing my income" },
  { key: "rt_spend", label: "Controlling my spending" },
  { key: "rt_save", label: "Saving and investing every month" },
  { key: "rt_discipline", label: "Investing with discipline" },
  { key: "rt_protect", label: "Protecting my family" },
  { key: "rt_learn", label: "Learning about money" },
] as const;

export const PAPERWORK = [
  check("pw_nominee", "Nominees are added on every bank, demat, fund and PF account"),
  check("pw_will", "I have a written will"),
  check("pw_list", "One list of all accounts, policies and loans exists"),
  check("pw_family", "My family knows where that list is and whom to call"),
  check("pw_kyc", "KYC, mobile number and email are up to date everywhere"),
];

export const AREAS = ["Income", "Spending", "Saving", "Investing", "Loans", "Protection", "Goals", "Learning", "Other"];
export const QUARTERS = ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"];
const years = Array.from({ length: 31 }, (_, i) => String(PLAN_YEAR + i));

export const TABS: Tab[] = [
  {
    id: "review", label: `${REVIEW_YEAR} review`, title: `How did ${REVIEW_YEAR} go?`,
    intro: "Look back honestly before you plan ahead. Round figures are fine.",
    sections: [
      {
        id: "in", title: `Money that came in during ${REVIEW_YEAR}`, detail: "Whole-year totals, after tax.",
        fields: [
          money("r_salary", "Salary and bonus"),
          money("r_business", "Business or profession"),
          money("r_invest_income", "Dividends, interest and rent"),
          { ...money("r_gains", "Profit booked from investments", "Enter a loss with a minus sign"), signed: true },
          money("r_other_in", "Anything else"),
        ],
      },
      {
        id: "out", title: `Money that went out during ${REVIEW_YEAR}`, detail: "Whole-year totals. Leave investments out; they come next.",
        fields: [
          money("r_household", "Household and rent"),
          money("r_emi", "Loan EMIs"),
          money("r_education", "Education"),
          money("r_medical", "Medical and insurance premiums"),
          money("r_lifestyle", "Travel, eating out, shopping"),
          money("r_big", "Big one-time expenses", "Wedding, vehicle, renovation, gifts"),
        ],
      },
      { id: "put", title: "Money you put to work", fields: [money("r_invested", `Total invested in ${REVIEW_YEAR}`, "New money into funds, stocks, PF, gold and so on"), money("r_prepaid", "Extra loan repayment", "Above the regular EMI")] },
      {
        id: "reflect", title: "What the year taught you",
        fields: [
          { key: "r_goals_met", label: `Did you meet your money goals for ${REVIEW_YEAR}?`, kind: "choice", options: ["Yes, fully", "Partly", "No", "I had no clear goals"] },
          long("r_win", "Your best money decision", "e.g. Started a ₹10,000 SIP and never skipped it"),
          long("r_mistake", "Your costliest money mistake, and roughly what it cost", "e.g. Bought a stock on a tip and lost ₹40,000"),
          long("r_avoided", "One money job you kept putting off", "e.g. Buying term insurance"),
          long("r_surprise", "Which expense surprised you most?"),
          long("r_lesson", `The one lesson you will carry into ${PLAN_YEAR}`),
        ],
      },
      { id: "rate", title: "Rate yourself", detail: "1 is poor, 5 is excellent. Your lowest scores appear in the summary.", fields: RATINGS.map((r) => rating(r.key, r.label)) },
    ],
  },
  {
    id: "networth", label: "Net worth", title: "What do you own, and what do you owe?",
    intro: `Use today's values. This is your starting line for ${PLAN_YEAR}.`,
    sections: [
      {
        id: "own", title: "What you own",
        fields: [
          money("as_cash", "Bank balance and FDs"),
          money("as_stocks", "Stocks"),
          money("as_funds", "Equity mutual funds and ETFs"),
          money("as_pf", "EPF, PPF, NPS and bonds"),
          money("as_gold", "Gold and silver"),
          money("as_property", "Property and land", "Leave out the home you live in"),
          money("as_other", "Other investments"),
          money("as_home", "The home you live in", "Counts in net worth, but not towards financial freedom"),
        ],
      },
      {
        id: "owe", title: "What you owe", detail: "Add each loan or card balance. Months left are worked out from the EMI plus any extra you plan to pay.",
        table: {
          key: "debts", add: "Add a loan", empty: "No loans added. If you have none, well done.", max: 15,
          columns: [
            text("name", "Loan", "Home loan"),
            money("amount", "Balance left"),
            percent("rate", "Interest % a year"),
            money("emi", "EMI a month"),
            money("extra", `Extra a month in ${PLAN_YEAR}`),
          ],
        },
      },
      { id: "lastyear", title: "Compare with last year", fields: [{ ...money("nw_last", `Net worth at the start of ${REVIEW_YEAR}`, "If you know it"), signed: true }] },
    ],
  },
  {
    id: "budget", label: `${PLAN_YEAR} budget`, title: `Your monthly money plan for ${PLAN_YEAR}`,
    intro: "Give every rupee a job before the month begins. Loan EMIs are picked up from the Net worth tab.",
    sections: [
      {
        id: "b_in", title: "Income each month", detail: "After tax, on average.",
        fields: [money("b_salary", "Salary"), money("b_business", "Business or profession"), money("b_passive", "Rent, dividends and interest"), money("b_other_in", "Anything else")],
      },
      {
        id: "b_need", title: "Needs each month",
        fields: [
          money("b_housing", "Rent and maintenance"), money("b_household", "Groceries, bills and help"), money("b_education", "Education"),
          money("b_medical", "Medical and insurance premiums"), money("b_transport", "Fuel and transport"), money("b_family", "Support for family"),
        ],
      },
      { id: "b_want", title: "Wants", fields: [money("b_lifestyle", "Eating out, shopping, subscriptions (monthly)"), money("b_yearly", "Travel, festivals and one-time buys (whole year)", "Spread over 12 months for you")] },
      { id: "b_inv", title: "Investing each month", detail: "Pay yourself first. Leave out the extra loan payments; they are already counted.", fields: [money("b_sip", "Mutual fund SIPs"), money("b_stocks", "Direct stocks"), money("b_pf", "PF, PPF and NPS"), money("b_other_inv", "Emergency fund, gold and others")] },
      { id: "b_change", title: "What will change", fields: [long("b_cut", "One expense you will cut", "e.g. Two unused subscriptions, ₹900 a month"), long("b_earn", "One way you will earn more", "e.g. Ask for a raise in April; two consulting clients")] },
    ],
  },
  {
    id: "investing", label: "Investing", title: "Your investing plan and rules",
    intro: "First see how you invested last year, then write the rules you will follow this year.",
    sections: [
      {
        id: "i_past", title: `Your ${REVIEW_YEAR} investing record`,
        fields: [
          { key: "i_return", label: "Portfolio return for the year (%)", kind: "percent", signed: true, hint: "Use a minus sign for a loss" },
          { key: "i_bench", label: "Nifty 50 return for the same period (%)", kind: "percent", signed: true, hint: "Look this up and enter it" },
          { key: "i_trades", label: "Number of trades", kind: "number" },
          { key: "i_reasons", label: "Did you write a reason before each buy?", kind: "choice", options: ["Always", "Mostly", "Sometimes", "Never"] },
          long("i_best", "Best investment, and why it worked"),
          long("i_worst", "Worst investment, and what you missed"),
        ],
      },
      { id: "i_mix", title: `Your target mix for ${PLAN_YEAR}`, detail: "What share of your investments should sit in each? The total should be 100%.", fields: ASSET_CLASSES.map((c) => percent(`t_${c.key}`, c.label)) },
      {
        id: "i_rules", title: "Your rules",
        fields: [
          percent("i_max_stock", "Most I will put in one stock (%)"),
          percent("i_max_sector", "Most I will put in one sector (%)"),
          { key: "i_max_count", label: "Most stocks I will hold", kind: "number" },
          percent("i_stop", "I review or exit when a stock falls by (%)"),
          { key: "i_review", label: "I will review my portfolio", kind: "choice", options: ["Every week", "Every month", "Every quarter"] },
          long("i_buy_rule", "I buy only when", "e.g. Sales and profit are growing, debt is low, and I have written my reason"),
          long("i_sell_rule", "I sell when", "e.g. The reason I bought is no longer true"),
          long("i_never", "I will never", "e.g. Buy on a tip, trade with borrowed money, or average down a broken story"),
        ],
      },
      { id: "i_learn", title: "Getting better", fields: [long("i_skill", `Skills I will build in ${PLAN_YEAR}`, "e.g. Reading a balance sheet; scoring stocks on the Six Engine model"), { key: "i_books", label: "Books or courses I will finish", kind: "number" }] },
    ],
  },
  {
    id: "goals", label: "Goals", title: "What is the money for?",
    intro: "Put a price and a year on each goal. We work out what to invest each month to get there.",
    sections: [
      {
        id: "g_list", title: "Your goals", detail: `Each goal is due at the end of its year. Use the price you expect to pay then. Start from January ${PLAN_YEAR}.`,
        table: {
          key: "goals", add: "Add a goal", empty: "No goals yet. Try a child's education, a home, a vehicle or a family trip.", max: 15,
          columns: [
            text("name", "Goal", "Daughter's college"),
            money("target", "Amount needed"),
            { key: "year", label: "Needed by", kind: "choice", options: years },
            money("have", "Already saved for it"),
            percent("ret", "Expected return %", 10),
          ],
        },
      },
      { id: "g_why", title: "Why it matters", fields: [long("g_must", `The one goal you must not miss in ${PLAN_YEAR}`), long("g_why", "What will reaching it change for your family?")] },
    ],
  },
  {
    id: "protection", label: "Protection", title: "Is your family safe if something goes wrong?",
    intro: "Protection comes before growth. One hospital bill should not undo years of investing.",
    sections: [
      {
        id: "p_em", title: "Emergency fund",
        fields: [
          { key: "p_months", label: "Months of needs to keep ready", kind: "number", default: 6, hint: "Six is a common rule of thumb. Go higher if your income is irregular." },
          money("p_have", "Kept aside for emergencies today", "Part of your bank balance and FDs"),
        ],
      },
      {
        id: "p_life", title: "Life cover",
        fields: [
          { key: "p_depend", label: "Does anyone depend on your income?", kind: "choice", options: ["Yes", "No"] },
          money("p_cover", "Life cover you have today", "Total sum assured, including term plans"),
          { key: "p_multiple", label: "Years of income to cover", kind: "number", default: 10, hint: "A common starting point is 10. Your loans are added on top." },
        ],
      },
      { id: "p_health", title: "Health cover", fields: [money("p_health", "Family health cover you have today"), money("p_health_want", "Health cover you want", "Decide with hospital costs in your city in mind")] },
      { id: "p_paper", title: "Paperwork", detail: "Tick what is already done.", fields: PAPERWORK },
      {
        id: "p_tax", title: "Tax",
        fields: [
          { key: "p_regime", label: "Which tax regime will you use?", kind: "choice", options: ["New", "Old", "Not sure yet"] },
          check("p_tax_plan", "I will plan tax in April, not in March"),
          long("p_tax_note", "Tax questions to ask my CA", "e.g. Old or new regime for me? How do I set off my share losses?"),
        ],
      },
    ],
  },
  {
    id: "freedom", label: "Freedom", title: "When will your money pay your bills?",
    intro: "Your freedom number is what your investments must reach so that work becomes a choice.",
    sections: [
      {
        id: "f_need", title: "Your number",
        fields: [
          money("f_spend", "Family expenses in a year, at today's prices", `Leave blank to use your ${PLAN_YEAR} budget without loan EMIs`),
          { key: "f_multiple", label: "How many years of expenses to build", kind: "number", default: 30, hint: "Many planners use 25 to 35" },
        ],
      },
      {
        id: "f_assume", title: "Assumptions", detail: "These are guesses, not promises. Change them to see how the date moves.",
        fields: [percent("f_return", "Return on investments, a year (%)", 10), percent("f_inflation", "Rise in expenses, a year (%)", 6), percent("f_step", "Rise in monthly investing, a year (%)", 10)],
      },
      { id: "f_life", title: "Life after freedom", fields: [long("f_day", "What would you do with your days?")] },
    ],
  },
  {
    id: "action", label: "Action plan", title: `What will you focus on in ${PLAN_YEAR}?`,
    intro: "A plan works when it has a short list and a date. Come back here through the year and tick things off.",
    sections: [
      { id: "a_focus", title: "Your top three", fields: [text("a_word", `Your word for ${PLAN_YEAR}`, "e.g. Discipline"), text("a_1", "First focus"), text("a_2", "Second focus"), text("a_3", "Third focus")] },
      { id: "a_habits", title: "Stop, start, continue", fields: [long("a_stop", "I will stop"), long("a_start", "I will start"), long("a_keep", "I will continue")] },
      {
        id: "a_list", title: "Actions for the year",
        table: {
          key: "actions", add: "Add an action", empty: "No actions yet. The Summary tab suggests some from your answers.", max: 40,
          columns: [
            text("what", "Action", "Buy a term plan"),
            { key: "area", label: "Area", kind: "choice", options: AREAS },
            { key: "when", label: "By", kind: "choice", options: QUARTERS },
            check("done", "Done"),
          ],
        },
      },
      {
        id: "a_keepup", title: "Staying on track",
        fields: [
          { key: "a_review", label: "I will review this plan", kind: "choice", options: ["Every month", "Every quarter", "Twice a year"] },
          text("a_partner", "Who will hold you to it?", "e.g. My spouse, or an F3H friend"),
          text("a_reward", "How will you celebrate?"),
        ],
      },
    ],
  },
  { id: "summary", label: "Summary", title: `Your ${PLAN_YEAR} plan on one page`, intro: "Where you stand, what needs attention first, and your plan to take away in Excel.", sections: [] },
];

export const FIELDS = new Map(TABS.flatMap((t) => t.sections.flatMap((s) => s.fields ?? [])).map((f) => [f.key, f]));
export const TABLES = new Map(TABS.flatMap((t) => t.sections.flatMap((s) => (s.table ? [s.table] : []))).map((t) => [t.key, t]));

export const DISCLAIMER = "This planner is for learning and self-review. The checks use common rules of thumb and your own assumptions. It is not investment, insurance or tax advice.";

// Excel only
export const SUMMARY_SHEET = "Summary";
export const FREEDOM_SHEET = "Freedom path";
export const TRACKER_SHEET = "Monthly tracker";
export const COLUMN_WIDTHS = [44, 20, 30, 16, 18, 14, 18];
