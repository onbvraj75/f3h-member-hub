// Everything the webinar landing page says lives in this file, so copy changes never touch layout code.
//
// Wording rule while SEBI verification is pending: financial EDUCATION only. Keep out of this file:
// stocks, shares, market, invest/investment, fund, SIP, portfolio, returns, trading, profits, wealth,
// crore, and the Telugu forms (స్టాక్స్, పెట్టుబడి, షేర్లు, మార్కెట్, రాబడి). Meta reviews this page too.
// No scarcity claims (seats are not limited) and no fixed dates (the page rolls to the next class itself).

export const SITE = {
  brand: "Family Financial Freedom",
  tagline: "For every Indian family",
  contactEmail: "connect@familyfinancialfreedom.org",
  address: "#137, SARK2, Mokila, RR Dt, Telangana 501203",
  /** Meta pixel. Override with NEXT_PUBLIC_META_PIXEL_ID. */
  pixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID || "2236155560459506",
  /** Free Graphy course every sign-up is enrolled in. */
  graphyProductId: process.env.GRAPHY_PRODUCT_ID || "6aeb68a460cb38979a689226",
  /** Fallback when auto-enrol fails: the learner finishes sign-up on Graphy themselves. */
  graphyCourseUrl:
    "https://mpraju.graphy.com/courses/Start-Investing-with-AI-1793812644820-6aeb68a460cb38979a689226",
} as const;

/** Weekly class, in IST. 0 = Sunday. */
export const CLASS_SCHEDULE = {
  weekday: 0,
  hourIST: 11,
  minuteIST: 0,
  durationMin: 90,
  /** Sign-ups keep going to the live class for this long after it starts. */
  lateJoinMin: 30,
} as const;

export const CLASS_FACTS = {
  language: "Telugu + English",
  durationLabel: "90 నిమిషాలు",
  platform: "Zoom లో Live",
};

/** A headline is three parts so the middle one can be highlighted. */
export interface Headline {
  before: string;
  highlight: string;
  after: string;
  sub: string;
}

/**
 * Headline per ad angle. An ad links to `/class?v=retire` and the page opens with the same promise
 * the ad made. Unknown or missing `v` uses `plan`.
 */
export const HEADLINES: Record<string, Headline> = {
  plan: {
    before: "మీ కుటుంబం కోసం ఒక simple ",
    highlight: "Family Financial Plan",
    after: " — 90 నిమిషాల్లో నేర్చుకోండి",
    sub: "సమస్య జీతం కాదు, plan లేకపోవడం. కుటుంబం అంతా కలిసి money decisions తీసుకునే simple విధానాన్ని Free Telugu Live Class లో నేర్చుకోండి.",
  },
  retire: {
    before: "60 తర్వాత కూడా మీ కుటుంబం ",
    highlight: "ఎవరి మీదా ఆధారపడకూడదు",
    after: "",
    sub: "ముందుగా plan చేసిన వాళ్లకి, చివరి నిమిషంలో plan చేసిన వాళ్లకి చాలా తేడా ఉంటుంది. Retirement planning basics ని simple తెలుగులో నేర్చుకోండి.",
  },
  "3s": {
    before: "Save. Start. Stay. — 3 మాటల్లో ",
    highlight: "Family Financial Freedom",
    after: "",
    sub: "ముందు save, తర్వాత ఖర్చు. చిన్నగా అయినా ఈ రోజే మొదలుపెట్టి, మధ్యలో వదిలేయకుండా కొనసాగించే simple system.",
  },
  "10yr": {
    before: "10 ఏళ్ల ",
    highlight: "Family Financial Plan",
    after: " రాసుకోవడం నేర్చుకోండి",
    sub: "పెద్ద కలలను year-by-year చిన్న steps గా విడగొట్టి, నెలవారీ ఇంటి budget తో కలిపే simple విధానం.",
  },
  seed: {
    before: "చిన్న పొదుపు విత్తనం, ",
    highlight: "Financial Safety",
    after: " కి దారి",
    sub: "చిన్న మంచి అలవాటును ఆపకుండా చేస్తూ ఉంటే, కాలం దాన్ని పెద్దది చేస్తుంది. Compounding principle ని సులభమైన ఉదాహరణలతో నేర్చుకోండి.",
  },
};

export function pickHeadline(v: string | string[] | undefined): Headline {
  const key = (Array.isArray(v) ? v[0] : v)?.toLowerCase();
  return (key && HEADLINES[key]) || HEADLINES.plan;
}

export const GIFT_LINE = "🎁 Class చివరి వరకు ఉన్నవారికి 3 free bonuses";

/** Only numbers Raju can stand behind. */
export const TRUST_STATS = [
  { value: "25+ yrs", label: "IT experience" },
  { value: "13+ yrs", label: "Personal finance" },
  { value: "500+", label: "Families taught" },
];

export const PROBLEMS = {
  title: "ఇది చాలా కుటుంబాల కథ",
  lines: [
    "జీతం వస్తుంది. EMIs, school fees, ఇంటి ఖర్చులు — నెల చివరికి చాలా కుటుంబాలకు ఏమీ మిగలదు.",
    "చాలా ఇళ్లలో రాసిపెట్టిన family plan ఉండదు. పెద్ద నిర్ణయాలు అప్పటికప్పుడు జరిగిపోతాయి.",
    "“Retirement గురించి తర్వాత చూద్దాం” — మనలో చాలా మంది ఇలాగే అనుకుంటాం.",
  ],
  closing: "సమస్య జీతం కాదు — plan లేకపోవడం.",
};

export const LEARN = {
  title: "90 నిమిషాల్లో మీరు నేర్చుకునేవి",
  intro: "ఒక్క Sunday morning. మూడు simple ideas. జీవితాంతం ఉపయోగపడే family money habits.",
  cards: [
    {
      title: "3S Money Habit: Save. Start. Stay.",
      body: "జీతం వచ్చిన రోజే కుటుంబం కోసం ఒక భాగం పక్కన పెట్టే simple system. ముందు save, తర్వాత ఖర్చు.",
    },
    {
      title: "10 ఏళ్ల Family Financial Plan, ఒక్క page లో",
      body: "కుటుంబం అంతా కూర్చుని goals రాసుకుని, వాటిని year-by-year steps గా మార్చి, నెలవారీ budget తో కలపడం.",
    },
    {
      title: "Free AI tools తో తెలివిగా plan చేయడం",
      body: "Phone లో ఉండే free AI tools ని budget, planning, కొత్త విషయాలు నేర్చుకోవడానికి ఎలా వాడాలో live demo.",
    },
  ],
};

export const FIT = {
  title: "ఈ class మీ కోసమేనా?",
  yes: [
    "కుటుంబ ఖర్చులు, పొదుపు ని ఒక clear plan తో నడపాలనుకుంటే",
    "Money విషయాల్లో మీరు పూర్తి beginner అయితే",
    "AI tools ని రోజువారీ planning కి వాడటం నేర్చుకోవాలనుకుంటే",
    "పిల్లలకు కూడా మంచి money habits నేర్పించాలనుకుంటే",
  ],
  no: [
    "Tips, shortcuts లేదా get-rich-quick ఆలోచనల కోసం చూస్తుంటే",
    "90 నిమిషాలు పూర్తిగా కూర్చోలేకపోతే",
    "నేర్చుకున్నది ఆచరించడానికి సిద్ధంగా లేకపోతే",
  ],
};

export const HOST = {
  name: "M. P. Raju",
  role: "Founder, Family Financial Freedom",
  photo: "/landing/raju.jpg",
  story: [
    "25 ఏళ్లు IT రంగంలో పని చేశాను. చాలా సంవత్సరాలు మంచి జీతం వచ్చినా, కుటుంబానికి ఒక clear plan లేదు.",
    "తర్వాత నేను నేర్చుకుని, ఆచరించిన simple system — 3S: Save. Start. Stay. గత 13+ ఏళ్లుగా అదే నా కుటుంబాన్ని నడిపిస్తోంది.",
    "ఇప్పుడు ఆ అనుభవాన్ని simple తెలుగులో మీ కుటుంబంతో పంచుకోవాలన్నదే ఈ free class.",
  ],
};

export interface Testimonial {
  /** Set to true once the person has given written consent and the card is filled in. */
  show: boolean;
  name: string;
  /** City and job, e.g. "Hyderabad · Teacher". */
  meta: string;
  quote: string;
  /** Path under /public (e.g. "/landing/testimonials/anitha.jpg") or empty. */
  photo: string;
  /** Optional YouTube video id for a 30–60 second clip. */
  youtubeId: string;
}

/**
 * Three slots, hidden until real stories exist. The whole section stays hidden while every slot is
 * off. Quotes should be about learning and clarity, never money made.
 */
export const TESTIMONIALS: Testimonial[] = [
  { show: false, name: "", meta: "", quote: "", photo: "", youtubeId: "" },
  { show: false, name: "", meta: "", quote: "", photo: "", youtubeId: "" },
  { show: false, name: "", meta: "", quote: "", photo: "", youtubeId: "" },
];

export const BONUSES = {
  title: "3 Free Bonuses",
  note: "Class చివరి వరకు live లో ఉన్నవారికి మాత్రమే",
  items: [
    { title: "Family Money Starter Check", body: "వెంటనే మొదలుపెట్టగల 10 simple family money actions." },
    { title: "10-Year Family Plan Template", body: "కుటుంబం అంతా కలిసి నింపుకునే ఒక్క page plan." },
    { title: "25 AI Prompts for Family Planning", body: "Budget, goals, కొత్త విషయాలు నేర్చుకోవడానికి ready-to-use prompts." },
  ],
};

export const WALKAWAY = {
  title: "Class తర్వాత మీ చేతిలో ఉండేవి",
  items: [
    "మీ కుటుంబం కోసం ఒక్క page లో 10 ఏళ్ల plan",
    "అదే రోజు మొదలుపెట్టగల 3S habit",
    "నెలవారీ ఇంటి budget ని simple గా రాసుకునే విధానం",
    "కుటుంబం అంతా కలిసి money decisions తీసుకునే అలవాటు",
    "Planning కి free AI tools వాడే confidence",
    "మీ ప్రశ్నలకు Raju తో live Q&A",
  ],
};

export const MISSION = {
  eyebrow: "The Mission",
  title: "10,000 తెలుగు కుటుంబాలకు financial education",
  body: "Schools నేర్పించవు. Colleges నేర్పించవు. అందుకే మేము నేర్పిస్తాం — simple గా, నిజాయితీగా, మీ కష్టార్జితాన్ని గౌరవిస్తూ.",
};

export const FAQ = [
  {
    q: "నేను పూర్తి beginner. నాకు అర్థమవుతుందా?",
    a: "అవును. Class మొత్తం simple తెలుగులో, రోజువారీ ఉదాహరణలతో ఉంటుంది. ముందు అనుభవం అవసరం లేదు.",
  },
  {
    q: "AI లేదా coding తెలియాలా?",
    a: "అవసరం లేదు. Phone లో ఉండే free AI tools ని ఎలా వాడాలో step by step చూపిస్తాం.",
  },
  {
    q: "Class ఎక్కడ జరుగుతుంది?",
    a: "Zoom లో online. Register చేసిన తర్వాత join link మీ email కి, reminder మీ WhatsApp కి వస్తాయి.",
  },
  {
    q: "ఇది నిజంగా free నా?",
    a: "అవును, ఈ live class పూర్తిగా free. 10,000 కుటుంబాలకు financial education అందించాలన్నదే మా mission.",
  },
  {
    q: "Class miss అయితే ఏమిటి?",
    a: "తర్వాతి session కి ఈ page లోనే మళ్ళీ register చేసుకోవచ్చు.",
  },
  {
    q: "ఇది financial advice నా?",
    a: "కాదు. ఇది కేవలం financial education. మేము ఎవరికీ personal advice లేదా recommendations ఇవ్వం.",
  },
];

export const DISCLAIMER =
  "Family Financial Freedom provides financial education only. We do not give personal financial advice or recommendations, and we are not registered with SEBI as an Investment Adviser or Research Analyst. Testimonials, where shown, reflect individual learning experiences and are not typical or guaranteed outcomes.";
