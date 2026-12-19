// All shared interface text in one place (spec 3.4), so Uzbek and Russian can be added later.
// Short sentences that a student with IELTS 5.5 can understand.

export const t = {
  brand: "TopTierPrep AI",
  slogan: "TOP TIER PREP IS YOUR WAY TO TOP TIER SCHOOLS.",
  nav: {
    home: "Home",
    matches: "Matches",
    nextMove: "Next Best Move",
    universities: "Universities",
    advisor: "Advisor",
    profile: "My Profile",
    insights: "Insights",
    label: "Main menu",
  },
  theme: {
    label: "Toggle light or night theme",
    // The toggle's name; screen readers add "pressed" when Night is on.
    night: "Night theme",
    toNight: "Switch to night theme",
    toLight: "Switch to light theme",
  },
  marketing: {
    menu: "Site menu",
    universities: "Universities",
    buildPlan: "Build my plan",
    footer: "An AI admissions copilot for students from Uzbekistan, Kazakhstan, Kyrgyzstan, Tajikistan and Turkmenistan.",
    noPromise: "We never promise admission or funding. Every fact has an official source, a year and a check date.",
  },
  zoneTime: (city: string) => `${city} time`,
  fitNotChance: "This shows how well the university fits you. It is not your chance of admission.",
  lists: {
    match: "Matches",
    not_yet: "Not Yet",
    not_fit: "Not a Fit",
    not_chosen: "Not in your countries",
  },
  levels: {
    ambitious: "Ambitious",
    target: "Target",
    more_accessible: "More Accessible",
  },
  confidence: {
    high: "Data confidence: High",
    medium: "Data confidence: Medium",
    low: "Data confidence: Low",
  },
  status: {
    not_confirmed: "Not confirmed",
  },
  award: {
    eligible: "Eligible to apply",
    possibly_eligible: "Possibly eligible",
    not_eligible: "Not eligible",
    closed: "Closed",
  },
  citizenship: {
    yes: "Open to my citizenship: Yes",
    no: "Open to my citizenship: No",
    not_confirmed: "Open to my citizenship: Not confirmed",
  },
  xray: {
    title: "Cost X-Ray",
    gapToday: "Gap today",
    gapTodayHelp: "What is missing if you get no funding",
    gapIfFunded: "Gap if funded",
    gapIfFundedHelp: "With the best funding you may be eligible for",
    notAwarded: "Not awarded yet",
    atLeast: "at least",
    // "at least $0" says nothing (spec F6): say what we know and what we do not.
    zeroKnown: "Could be $0 for the published costs. Other costs not confirmed.",
    zeroKnownShort: "$0 for published costs",
    notConfirmed: "Not confirmed",
    decidesPolicy: "Could be close to $0. The university decides your family's share.",
    decidesOffer: "Depends on the aid offer. Full coverage is not confirmed.",
    tuitionWaived: "Tuition waived. Other costs not confirmed.",
  },
  blockers: {
    sat_missing: "Needs an SAT score",
    sat_below_minimum: "Needs a higher SAT score",
    english_missing: "Needs an English test score",
    english_below_minimum: "Needs a higher English score",
    diploma_not_accepted: "Your diploma type is not accepted",
    country_avoided: "In a country you do not want",
    no_bachelor_program: "This program is not offered",
    deadline_passed: "The deadline has passed. Check next year",
    citizenship_not_accepted: "Not open to your citizenship",
    graduation_window: "You finished school too long ago for this route",
    age: "Above the age limit",
  } as Record<string, string>,
  warnings: {
    deadline_not_confirmed: "Deadline not confirmed",
    english_minimum_not_confirmed: "English minimum not confirmed",
    english_scale_not_comparable: "No published minimum for your English test",
    sat_policy_not_confirmed: "SAT policy not confirmed",
    graduation_year_unknown: "Add your graduation year to check this rule",
    diploma_unknown: "Add your diploma type to check this rule",
    age_unknown: "Add your birth year to check this rule",
    budget_rate_missing: "No official rate for your budget currency yet, so the gap is not confirmed",
  } as Record<string, string>,
  // No demo student (user decision, 19 Dec 2026): pages without a plan ask the visitor to build one or sign in.
  startPlan: {
    title: (page: string) => `Build your plan to see ${page}`,
    build: "Build my plan",
    signIn: "Sign in",
    pages: {
      home: "your Home",
      matches: "your Matches",
      nextMove: "your Next Best Move",
      advisor: "the AI advisor",
      profile: "your profile",
    },
  },
  errors: {
    generic: "Something went wrong. Your data is safe. Try again.",
    noProfile: "Build your plan first.",
  },
};
