// Interface text for Matches (spec F5, F6). One place, so Uzbek and Russian can follow (spec 3.4).
// Short sentences that a student with IELTS 5.5 can understand. No helper lines: the numbers and labels speak.

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const matchesText = {
  title: "Matches",
  metaTitle: "Matches · TopTierPrep AI",
  sections: {
    match: "Matches",
    notYet: "Not Yet",
    notFit: "Not a Fit",
    alsoWorth: "Also worth a look",
    alsoWorthLink: "See it in your Next Best Move",
    alternatives: "Alternative majors (outside your chosen subject)",
    alternativesToggle: (n: number, major: string) =>
      `Show ${plural(n, "alternative university", "alternative universities")} in other subjects (no confirmed ${major} program)`,
    alternativesHint: (major: string) =>
      `None of these checked universities have a confirmed bachelor's program in ${major} yet. They are excluded from your Matches count unless you explore them as alternatives below.`,
    count: (n: number) => plural(n, "university", "universities"),
  },
  health: {
    title: "List health check",
    addSafer: (n: number) => `Add at least ${plural(n, "safer option", "safer options")}.`,
    balanced: "Your list has enough safer options.",
    noMatches: "You have no Matches yet. Look at Not Yet: one step could open a university.",
    needsAttention: "Needs attention",
    looksGood: "Looks good",
  },
  card: {
    matchScore: "Match score",
    programNotConfirmed: "Program not confirmed",
    alternativeMajor: (requested: string) => `Alternative major · ${requested} not confirmed`,
    reasons: "Why it fits",
    warning: "Check this",
    details: "See all facts",
  },
  reasons: {
    same_major: (program: string) => `Offers your major: ${program}`,
    related_major: (program: string) => `Offers your second major: ${program}`,
    sat_above_range: "Your SAT is above the published range",
    sat_inside_range: "Your SAT is inside the published range",
    sat_above_minimum: "Your SAT meets the published minimum",
    english_above: "Your English score is above the minimum",
    english_meets: "Your English score meets the minimum",
    funding_policy: "Funding is given by policy to students who qualify",
    funding_competitive: "Scholarships exist, but they are competitive",
    budget_covers: "Your budget covers the yearly cost",
    deadline_open: (days: number) => `The next deadline is open: ${plural(days, "day", "days")} left`,
  },
  derivedWarnings: {
    costs_incomplete: "Some costs are not published.",
    deadline_soon: (days: number) => `The deadline is close: ${plural(days, "day", "days")} left`,
  },
  stand: {
    title: "Where You Stand",
    sat: "SAT",
    english: "English",
    funding: "Funding",
    satLabels: {
      above_range: "Above the range",
      inside_range: "Inside the range",
      below_range: "Below the range",
      above_minimum: "Above the minimum",
      below_minimum: "Below the minimum",
      not_published: "Not published",
      no_score: "No score yet",
    },
    englishLabels: {
      above: "Above the minimum",
      meets: "Meets the minimum",
      below: "Below the minimum",
      not_published: "Not published",
      no_score: "No score yet",
    },
    fundingLabels: {
      policy: "Given by policy",
      competitive: "Competitive",
      unclear: "Unclear",
      none: "None found",
    },
  },
  xray: {
    title: "Cost X-Ray, year 1",
  },
  deadline: {
    title: "Next deadline",
    left: (days: number) => (days === 0 ? "Closes today" : `${plural(days, "day", "days")} left`),
    yearNotConfirmed: "Date from the last cycle. This year's date is not confirmed.",
    none: "Not confirmed",
  },
  rounds: {
    regular: "Regular round",
    early_decision_2: "Early Decision II",
    priority: "Priority round",
    rolling_final: "Final round",
    sat_track: "SAT track",
  } as Record<string, string>,
  notYet: {
    blockedBy: "What blocks you",
    have: (have: string) => `You have ${have}.`,
    accepted: (list: string) => `Accepted: ${list}.`,
    target: (test: string, score: string, university: string) => `Your target: ${test} ${score}. It opens ${university}.`,
    targetUnknown: (test: string, university: string) => `Your target: take the ${test}. It opens ${university}.`,
    empty: "Nothing is in Not Yet. No test score is blocking you right now.",
  },
  tests: {
    sat: "SAT",
    ielts: "IELTS",
    toefl_ibt_2026: "TOEFL iBT",
    toefl_ibt_legacy: "TOEFL iBT",
    duolingo: "Duolingo English Test",
    english: "English test",
  } as Record<string, string>,
  diplomas: {
    national: "National diploma",
    a_level: "A-level",
    ib: "IB Diploma",
    ap: "AP",
    other: "Other diploma",
    foundation: "Foundation year",
  } as Record<string, string>,
  notFit: {
    show: (n: number) => `Show ${plural(n, "university", "universities")} that ${n === 1 ? "is" : "are"} Not a Fit`,
    lastDeadline: (d: string) => `Last deadline: ${d}.`,
    allowedYears: (n: number) => `Allowed: ${plural(n, "year", "years")} after school.`,
    maxAge: (n: number) => `Age limit: ${n}.`,
    empty: "Nothing is in Not a Fit.",
  },
  empty: {
    title: "No checked universities yet",
    noMatches: "No university fits your profile yet. Look at Not Yet below to see what would open one.",
  },
  error: {
    title: "Matches could not load",
    text: "Something went wrong. Your data is safe. Try again.",
    retry: "Try again",
  },
};
