// Interface text for Next Best Move (spec 2.4, 3.4). Short sentences, no promises (spec 1.6 rule 3).
import type { FundingGroup } from "@/logic/opportunities";

// Course links (spec 2.4 "Link to TopTierPrep courses"). One place, so they are easy to change.
export const PREP_LINKS = {
  sat: "https://toptierprep.com",
  ielts: "https://toptierprep.com",
} as const;

const MAJORS: Record<string, string> = {
  computer_science: "Computer Science",
  engineering: "Engineering",
  business: "Business",
  economics: "Economics",
  mathematics: "Mathematics",
  natural_sciences: "Natural Sciences",
  social_sciences: "Social Sciences",
  humanities: "Humanities",
  arts: "Arts",
  medicine: "Medicine",
};

const TESTS: Record<string, string> = {
  ielts: "IELTS",
  toefl_ibt_2026: "TOEFL iBT",
  toefl_ibt_legacy: "TOEFL iBT",
  duolingo: "Duolingo English Test",
  sat: "SAT",
};

// "Not confirmed: ..." items. Warning codes come from the matching (src/logic/matching.ts).
const NOT_CONFIRMED: Record<string, string> = {
  living_costs: "living costs",
  costs: "costs",
  english_rule: "English rule",
  deadline_year: "the year of the deadline",
  award_citizenship: "if the award is open to your citizenship",
  deadline_not_confirmed: "deadline",
  english_minimum_not_confirmed: "English minimum score",
  english_scale_not_comparable: "a minimum for your English test",
  sat_policy_not_confirmed: "SAT policy",
  graduation_year_unknown: "graduation year rule (add your graduation year)",
  diploma_unknown: "diploma rule (add your diploma type)",
  age_unknown: "age rule (add your birth year)",
};

const plain = (code: string) => code.replaceAll("_", " ");

export const nm = {
  title: "Next Best Move",
  subtitle: "What could you change to get more real options? We test one change at a time on a copy of your profile. Your saved profile does not change.",
  demoBadge: "Demo student (fictional)",
  today: {
    title: "Your situation today",
    sat: "SAT",
    ielts: "IELTS",
    notTaken: "Not taken yet",
    matches: "Matches",
    notYet: "Not Yet",
    budget: "Family budget per year",
    budgetNotConfirmed: "Not confirmed",
    aboutUsd: (usd: string, rateDate: string | null) => (rateDate ? `About ${usd} (rate of ${rateDate})` : `About ${usd}`),
    groupsTitle: "Your Matches by funding group",
    groupCount: (n: number) => (n === 1 ? "1 program" : `${n} programs`),
  },
  groups: {
    1: { label: "Within reach by policy", help: "Published policy funding could close the gap." },
    2: { label: "Only if you win", help: "Within budget only if you win a competitive award." },
    3: { label: "Gap remains", help: "A gap stays even with the best possible funding." },
    4: { label: "Cost not confirmed", help: "Some costs are not published." },
  } satisfies Record<FundingGroup, { label: string; help: string }>,
  groupName: (n: FundingGroup) => `Group ${n}`,
  decidedByUniversity: "The university decides your family's share.",
  tuitionWaivedOtherCosts: "Tuition waived. Other costs not confirmed.",
  sections: { scores: "Scores", countries: "Countries", timing: "Timing", program: "Program" },
  best: "Your best next move",
  noBest: "No single change opens a new program in our data right now. The cards below show what each change would do.",
  noPaths: "We found no changes to test for your profile.",
  empty: "We have no checked universities to test yet. Please come back later.",
  action: {
    sat: (to: number) => `Raise your SAT to ${to}`,
    ielts: (to: number) => `Raise your IELTS to ${to.toFixed(1)}`,
    country: (name: string) => `Add ${name} to your countries`,
    year: (year: number) => `Start in ${year} instead`,
    major: (major: string) => `Try your second-choice major: ${major}`,
  },
  nowTarget: "Now and target",
  field: { sat: "SAT", ielts: "IELTS", countries: "Countries", year: "Start year", major: "Major" },
  anyCountry: "Any country",
  newPrograms: "New programs meeting requirements",
  newFunding: "New funding options",
  noNewFunding: "No new funding options",
  moneyEffect: "Money effect",
  deadline: "Deadline",
  sources: "Sources",
  confirmed: "Confirmed",
  notConfirmed: "Not confirmed",
  nothingConfirmed: "No key rule confirmed yet",
  checkTime: "Check the time on the official page.",
  daysLeft: (n: number) => (n === 1 ? "1 day left" : `${n} days left`),
  lastCycle: "Last cycle date. New dates are not published yet.",
  deadlineNotConfirmed: "Deadline not confirmed",
  tooLate: "Not enough time for this start year. Possible for the next one.",
  tooLateDetail: (name: string, days: number) => `${name}: the deadline is in ${days} days. That is not enough time for a new score.`,
  nothing: {
    sat: (points: number) => `Raising your SAT by ${points} points opens no new program in our data.`,
    ielts: (points: string) => `Raising your IELTS by ${points} opens no new program in our data.`,
    country: (name: string) => `Adding ${name} opens no new program in our data.`,
    year: (year: number) => `Starting in ${year} opens no new program in our data.`,
    major: (major: string) => `Changing your major to ${major} opens no new program in our data.`,
  },
  blockedByCountry: (name: string, country: string) =>
    `${name} would meet this rule, but it is in a country you have not chosen yet (${country}). See the Countries paths.`,
  newNotYet: (name: string, reason: string) => `${name} moves into Not Yet: ${reason}.`,
  choose: "Choose This Path",
  chooseHelp: "Opens the university page. Saving a path with your approval comes next.",
  prep: { sat: "SAT prep on TopTierPrep", ielts: "IELTS prep on TopTierPrep" },
  noPromise: "Reaching a target does not guarantee admission or funding.",
  effort: { 1: "Effort: low", 2: "Effort: medium", 3: "Effort: high" } as Record<number, string>,
  funding: {
    waiver: "Tuition waived",
    full_tuition: "Full tuition award",
    full_need: "Need-based aid",
    fixed: (amount: string | null) => (amount ? `Award of up to ${amount}` : "Award, amount not confirmed"),
    certainty: {
      policy: "by published policy",
      competitive: "competitive: only if you win",
      unclear: "certainty not confirmed",
    },
  },
  // "your target" when the score is the one this path changes: the student does not have it yet.
  confirmedFact: {
    sat_minimum: (minimum: number, have: number, target: boolean) => `minimum SAT ${minimum}, ${target ? "your target" : "you have"} ${have}`,
    sat_range: (low: number, high: number, have: number, target: boolean) => `SAT middle range ${low} to ${high}, ${target ? "your target" : "you have"} ${have}`,
    sat_optional: "SAT is optional",
    english_minimum: (test: string, minimum: number, have: number, target: boolean) =>
      `minimum ${TESTS[test] ?? plain(test)} ${minimum}, ${target ? "your target" : "you have"} ${have}`,
  },
  notConfirmedFact: (code: string, detail?: string) =>
    code === "rule_unknown" && detail ? `${plain(detail)} rule` : NOT_CONFIRMED[code] ?? plain(code),
  blockerReason: (blocker: { code: string; target?: unknown; test?: unknown }) => {
    const test = typeof blocker.test === "string" ? TESTS[blocker.test] ?? plain(blocker.test) : "English test";
    if (blocker.code === "sat_below_minimum" || (blocker.code === "sat_missing" && blocker.target != null)) return `needs SAT ${String(blocker.target)}`;
    if (blocker.code === "sat_missing") return "needs an SAT score";
    if (blocker.code === "english_below_minimum" || (blocker.code === "english_missing" && blocker.target != null)) return `needs ${test} ${String(blocker.target)}`;
    if (blocker.code === "english_missing") return "needs an English test score";
    return plain(blocker.code);
  },
  major: (code: string | null) => (code ? MAJORS[code] ?? plain(code) : "Not confirmed"),
  errorTitle: "We could not load your next moves",
  errorBody: "Something went wrong. Your data is safe. Try again.",
  retry: "Try again",
  loading: "Testing changes on a copy of your profile...",
};
