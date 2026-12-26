// A made-up plan used by the tests.
import { normalizePlan, type Plan } from "./calc";

export const samplePlan = (): Plan =>
  normalizePlan({
    fields: {
      r_salary: 1500000, r_business: 300000, r_invest_income: 60000, r_gains: -40000, r_other_in: 100000,
      r_household: 540000, r_emi: 420000, r_education: 150000, r_medical: 50000, r_lifestyle: 120000, r_big: 80000,
      r_invested: 300000, r_goals_met: "Partly", r_win: "Never skipped my SIP, even in the March fall", r_mistake: "Bought a small-cap on a tip and lost ₹40,000",
      r_avoided: "Buying term insurance", r_lesson: "Write the reason before every buy",
      rt_earn: 4, rt_spend: 3, rt_save: 4, rt_discipline: 2, rt_protect: 2, rt_learn: 5,
      as_cash: 350000, as_stocks: 1450000, as_funds: 900000, as_pf: 1100000, as_gold: 400000, as_property: 0, as_home: 7500000, nw_last: 7900000,
      b_salary: 135000, b_business: 25000, b_passive: 5000,
      b_housing: 6000, b_household: 32000, b_education: 13000, b_medical: 4500, b_transport: 7000, b_family: 5000, b_lifestyle: 9000, b_yearly: 90000,
      b_sip: 20000, b_stocks: 7000, b_pf: 5000, b_cut: "Two unused subscriptions, ₹900 a month",
      i_return: 9, i_bench: 11.5, i_trades: 46, i_reasons: "Sometimes",
      t_equity: 60, t_fixed: 30, t_gold: 10, t_property: 0, t_other: 0, i_max_stock: 10, i_max_sector: 25, i_max_count: 15, i_stop: 15, i_review: "Every month",
      p_have: 200000, p_depend: "Yes", p_cover: 5000000, p_health: 500000, p_health_want: 1500000, pw_nominee: true, pw_kyc: true, p_regime: "New",
      a_word: "Discipline", a_1: "Clear the personal loan", a_2: "Buy the right term cover", a_3: "No trade without a written reason",
      a_stop: "Buying on tips", a_start: "A money review with my spouse each month", a_keep: "My SIPs", a_review: "Every quarter",
    },
    rows: {
      debts: [
        { name: "Home loan", amount: 2700000, rate: 8.6, emi: 28000 },
        { name: "Personal loan", amount: 280000, rate: 14, emi: 9500, extra: 5000 },
      ],
      goals: [
        { name: "Daughter's college", target: 2500000, year: "2033", have: 400000, ret: 11 },
        { name: "Family trip", target: 200000, year: "2027", have: 50000, ret: 6 },
      ],
      actions: [{ what: "Buy a term plan", area: "Protection", when: "Jan–Mar", done: true }, { what: "Open a separate emergency account", area: "Saving", when: "Jan–Mar" }],
    },
  });
