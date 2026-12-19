// Interface text for the landing page (spec F1) and Home (spec F22). One place, so Uzbek and Russian can follow (spec 3.4).

export const landingText = {
  eyebrow: "AI admissions copilot for Central Asia",
  headline: "Your dream university. Your personalized AI strategy.",
  subheadline: "Discover universities, find scholarships, and build your application strategy with your personal AI admissions copilot.",
  mainButton: "Build My Admissions Plan",
  demoButton: "Try with a demo student",
  starting: "Starting...",
  continueButton: "Continue",
  continueNote: "You already have a plan open on this device.",
  demoNote: "The student is fictional. The universities, prices and dates are real.",
  noSignUp: "No sign-up needed. You get your own private copy.",
  stepsTitle: "How it works",
  steps: [
    { title: "Tell us", text: "Grades, tests, budget and goals." },
    { title: "See matches", text: "Universities that fit, with the reasons." },
    { title: "See the real cost", text: "What your family would really pay." },
    { title: "Ask and plan", text: "The AI advisor answers and builds your plan." },
  ],
  example: {
    title: "A real Cost X-Ray",
    intro: (sat: string, ielts: string, budget: string) =>
      `Calculated by code from official HKUST pages, for the demo student: SAT ${sat}, IELTS ${ielts}, family budget ${budget} a year.`,
    badge: "Example",
    student: "Demo student (fictional)",
    yearlyCost: "Full yearly cost (year 1)",
    budget: "Family budget",
    perYear: "a year",
    lines: "Cost lines",
    award: "Possible award",
    rate: (currency: string, date: string) => `${currency} converted with the official rate of ${date}.`,
    openFull: "See all costs, awards and the 4-year view after you start the demo.",
    unavailable: "The example could not load right now. Your plan still works. Try again later.",
  },
  costLabels: {
    tuition: "Tuition",
    fees: "Fees",
    books: "Books",
    housing: "Housing",
    food: "Food",
    room_board: "Room and board",
    transport: "Transport",
    personal: "Personal costs",
    insurance: "Insurance",
    other: "Other costs",
  } as Record<string, string>,
  prepTitle: "Need a higher score first?",
  prepText: "Raise your SAT or IELTS with TopTierPrep courses.",
  prepLinks: [
    { label: "SAT Prep", href: "https://toptierprep.com" },
    { label: "IELTS Prep", href: "https://toptierprep.com" },
  ],
};

export const homeText = {
  title: "Home",
  hello: (name: string | null) => (name ? `Hello, ${name}` : "Hello"),
  question: "What should you do now? Start with your matches.",
  continueButton: "Continue",
  demoNote: "The student is fictional. The universities, prices and dates are real.",
  signOut: "Sign out",
  checklist: {
    title: "Getting started",
    counter: (done: number, total: number) => `${done}/${total} done`,
    done: "Done",
    todo: "To do",
    items: {
      basics: "Add your basics",
      tests: "Add your test scores (or choose \"Not taken yet\")",
      budget: "Set your family budget",
      xray: "Open your first Cost X-Ray",
      advisor: "Ask the advisor one question",
      roadmap: "Create your roadmap",
    },
  },
  countdown: {
    title: "Nearest deadline",
    days: (days: number) => `${days} ${days === 1 ? "day" : "days"} left`,
    closes: (name: string, days: number) =>
      days === 0 ? `${name} closes today` : `${name} closes in ${days} ${days === 1 ? "day" : "days"}`,
    round: (round: string, date: string) => `${round} deadline: ${date}`,
    checkTime: "Check the time on the official page.",
    yearNotConfirmed: "Date from the last cycle. This year's date is not confirmed.",
    none: "No open deadline among your matches. Not confirmed.",
  },
  rounds: {
    priority: "Priority round",
    regular: "Regular round",
    rolling_final: "Final round",
    sat_track: "SAT track",
  } as Record<string, string>,
  summary: {
    title: "Your summary",
    label: "Written by code from your matches. Not AI.",
    fit: (matches: number, total: number, notYet: number) =>
      `${matches} of ${total} checked universities fit your profile now` +
      (notYet ? `, and ${notYet} more ${notYet === 1 ? "is" : "are"} Not Yet: one step could open ${notYet === 1 ? "it" : "them"}.` : "."),
    gap: (withGap: number, matches: number, notConfirmed: number) =>
      `${withGap} of your ${matches} ${matches === 1 ? "match leaves" : "matches leave"} a money gap today, before any funding` +
      (notConfirmed ? `, and ${notConfirmed} ${notConfirmed === 1 ? "has" : "have"} costs that are not confirmed.` : "."),
    noMatches: "No university fits your profile yet. Open Matches to see what would unlock one.",
  },
  top: {
    title: "Top 3 matches",
    seeAll: "See all matches",
    match: "Match",
    gapToday: "Gap today",
    atLeast: "at least",
    lowData: "Low data",
    empty: "No matches yet. Open Matches to see the Not Yet list and what would unlock it.",
  },
  error: {
    title: "Home could not load",
    retry: "Try again",
  },
};
