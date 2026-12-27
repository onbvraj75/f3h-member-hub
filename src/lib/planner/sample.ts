// A made-up plan used by the tests.
import { HOW, MINDSET } from "./config";
import { normalizePlan, type Plan } from "./calc";

export const samplePlan = (): Plan =>
  normalizePlan({
    fields: {
      name: "Asha", years: 6, stocks: 18, eq_now: 2400000, core: 70, how: HOW.calc, eq_start: 1900000, eq_added: 240000,
      ot_fixed: 900000, ot_gold: 400000, ot_cash: 300000,
      worked: ["Followed my rules", "Invested every month"], cost: ["Held losers too long", "Bought on tips"], mistake: 60000, lesson: "I held a falling stock for eight months without checking why I bought it",
      sys_rules: 3, sys_engine: 2, sys_size: 4, sys_assets: 3, sys_stages: 2,
      ...Object.fromEntries(MINDSET.map((m, i) => [m.key, m.options[[3, 1, 1, 2, 2][i]]])),
      income: 150000, expenses: 80000, invest: 30000, leak: "Two streaming plans nobody watches", yr_fixed: 60000, yr_gold: 30000, yr_self: 25000,
      why: ["Family financial freedom", "Children's education"], life: "Work is a choice, and evenings belong to the family", goal: 10000000, goal_year: "2032", ret_core: 12, ret_sat: 15,
      life_wealth: "Invest on the 5th of every month", life_health: "Walk 30 minutes a day", life_family: "Dinner together, no phones", life_learning: "Read 10 pages a day", life_top: "Health",
      letgo: "Checking prices before breakfast", n_books: 8, n_stocks: 12, n_sectors: 2, charity: 2,
      system: "Six Engine scoring", wont: ["Buy on tips", "Buy without a written exit"], wont_own: "Trade on expiry day", rv_harvest: false, rv_tax_month: "Apr",
    },
    rows: {
      spends: [{ what: "School fees", month: "Jun", amount: 120000 }, { what: "Family trip", month: "Oct", amount: 90000 }, { what: "Car insurance", month: "Aug", amount: 18000 }],
      dates: [{ what: "Family trip", month: "Oct", day: "9", days: 6 }, { what: "Health check-up", month: "Feb" }],
      tasks: [{ what: "Study group", every: "Every month" }],
    },
  });
