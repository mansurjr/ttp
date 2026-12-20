// Interface text for Next Best Move (spec 2.4, 3.4). Short sentences, no promises (spec 1.6 rule 3).
import type { FundingGroup } from "@/logic/opportunities";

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
  budget_rate_missing: "your budget in US dollars (no official rate for its currency yet)",
};

const plain = (code: string) => code.replaceAll("_", " ");

export const nm = {
  title: "Next Best Move",
  today: {
    title: "Your situation today",
    sat: "SAT",
    ielts: "IELTS",
    toefl: "TOEFL iBT",
    notTaken: "Not taken yet",
    planned: "Planned",
    matches: "Matches",
    notYet: "Not Yet",
    budget: "Family budget per year",
    budgetNotConfirmed: "Not confirmed",
    aboutUsd: (usd: string) => `About ${usd}`,
    rateDate: (when: string) => `Official rate of ${when}`,
    groupsTitle: "Your Matches by funding group",
  },
  groups: {
    1: { label: "Within reach by policy" },
    2: { label: "Only if you win" },
    3: { label: "Gap remains" },
    4: { label: "Cost not confirmed" },
  } satisfies Record<FundingGroup, { label: string }>,
  groupName: (n: FundingGroup) => `Group ${n}`,
  decidedByUniversity: "The university decides your family's share.",
  tuitionWaivedOtherCosts: "Tuition waived. Other costs not confirmed.",
  sections: { scores: "Scores", countries: "Countries", timing: "Timing", program: "Program" },
  best: "Your best next move",
  // Shown when no card opens a program for this start year. Cards that open nothing are hidden (user decision, 19 Dec 2026).
  noBest: "No single change opens a new program for this start year yet. The cards below show what could open later.",
  noPaths: "No single change opens a new program right now. Your Matches are the best place to start.",
  empty: "We have no checked universities to test yet. Please come back later.",
  action: {
    sat: (to: number) => `Raise your SAT to ${to}`,
    ielts: (to: number) => `Raise your IELTS to ${to.toFixed(1)}`,
    country: (name: string) => `Add ${name} to your countries`,
    year: (year: number) => `Start in ${year} instead`,
    major: (major: string) => `Try your second-choice major: ${major}`,
  },
  field: { sat: "SAT", ielts: "IELTS", countries: "Countries", year: "Start year", major: "Major" },
  anyCountry: "Any country",
  newPrograms: "New programs meeting requirements",
  newFunding: "New funding options",
  noNewFunding: "No new funding options",
  moneyEffect: "Money effect",
  deadline: "Deadline",
  confirmed: "Confirmed",
  notConfirmed: "Not confirmed",
  nothingConfirmed: "No key rule confirmed yet",
  daysLeft: (n: number) => (n === 1 ? "1 day left" : `${n} days left`),
  lastCycle: "Last cycle date. New dates are not published yet.",
  deadlineNotConfirmed: "Deadline not confirmed",
  tooLate: "Not enough time for this start year. Possible for the next one.",
  tooLateDetail: (name: string, days: number) => `${name}: the deadline is in ${days} days. That is not enough time for a new score.`,
  blockedByCountry: (name: string, country: string) =>
    `${name} would meet this rule, but it is in a country you have not chosen yet (${country}). See the Countries paths.`,
  newNotYet: (name: string, reason: string) => `${name} moves into Not Yet: ${reason}.`,
  choose: "Choose This Path",
  choosing: "Saving path...",
  chosen: "Chosen path",
  removeChoice: "Remove choice",
  chosenProfileUntouched: "Saved as your target path. Your profile stays unchanged until you edit it.",
  chosenBannerTitle: "Your chosen path",
  chosenBannerLead: "Your saved profile stays untouched while you work toward these target paths.",
  viewUniversity: (name: string) => `View ${name}`,
  chooseError: "Could not save this path. Try again.",
  sources: "Sources",
  checkedOn: (when: string) => `Checked ${when}`,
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
