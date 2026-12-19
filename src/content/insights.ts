// Text for the Insights dashboard (spec 1.7): what real students use and want. Counts only, no people.
export const insightsText = {
  metaTitle: "Insights | TopTierPrep AI",
  title: "Insights",
  tip: "Anonymous counts from the last 90 days. A group with fewer than 3 students is hidden, so no one can be picked out.",
  kpis: {
    visitors: "Visitors",
    demosStarted: "Demos started",
    plansSubmitted: "Plans built",
    advisorQuestions: "Advisor questions",
  },
  daily: { title: "Activity", tip: "Everything people did in the app each day: pages opened, searches, plans and questions.", series: "Actions" },
  charts: {
    countries: { title: "Countries students want", series: "Students" },
    majors: { title: "What they want to study", series: "Students" },
    citizenships: { title: "Where students are from", series: "Students" },
    budgets: { title: "Family budget per year", series: "Students" },
    universities: { title: "Most viewed universities", series: "Visitors" },
    filters: { title: "Filters people use", series: "Visitors" },
  },
  hidden: (n: number) => `${n} small ${n === 1 ? "group is" : "groups are"} hidden for privacy.`,
  notGiven: (n: number) => `${n} ${n === 1 ? "student has" : "students have"} no budget yet.`,
  empty: "Not enough students yet to show this safely.",
  filters: {
    q: "Search", country: "Country", major: "Major", type: "School type", satPolicy: "SAT policy",
    admit: "Acceptance rate", sat: "SAT range", tuitionMax: "Tuition", closingSoon: "Closing soon", bestFunding: "Best funding",
  } as Record<string, string>,
};
