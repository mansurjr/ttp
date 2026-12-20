// Text for the Application Check (spec 2.6 Part 4, F38). Short sentences for a student with IELTS 5.5 (spec 3.4).
// The logic returns codes and numbers (src/logic/application-check.ts); the words are here. No line predicts
// admission (spec 1.6 rule 3).
import { date, deadlineTime } from "@/lib/format";
import type { CheckLine, CheckSection, EnglishTest, EssayRef, LineLink, LineStatus, NonEssayPart } from "@/logic/application-check";
import type { EssayKind, LimitUnit } from "@/logic/essay-kinds";
import { COMMON_SHORT_NAMES, shortUniversityName } from "@/logic/essay-names";
import { studioText } from "./studio";
import { ut } from "./universities";

const n = (value: number) => value.toLocaleString("en-US");
const plural = (count: number, one: string, many: string) => `${n(count)} ${count === 1 ? one : many}`;
const unitWord = (unit: LimitUnit, count: number) => (unit === "words" ? plural(count, "word", "words") : plural(count, "character", "characters"));

/** "A", "A and B", "A, B and C". */
export function listWords(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** "MIT" for the Massachusetts Institute of Technology, "HKUST" for "The Hong Kong ... (HKUST)". */
export function universityShortName(name: string): string {
  return COMMON_SHORT_NAMES[name]?.[0] ?? shortUniversityName(name);
}

const KIND_PLURAL: Record<EssayKind, string> = {
  personal_statement: "Personal statements",
  supplemental: "Supplemental essays",
  short_answer: "Short answers",
  statement_of_purpose: "Statements of purpose",
  scholarship: "Scholarship essays",
  ucas: "UCAS statements",
};

/** "Short answer 2", or "Supplemental essay ("Why NYU")" when the student gave it a title. */
export function essayName(ref: EssayRef): string {
  const kind = studioText.kinds[ref.kind];
  const name = ref.numbered ? `${kind} ${ref.slot}` : kind;
  return ref.title ? `${name} ("${ref.title}")` : name;
}

const TEST_NAMES: Record<EnglishTest, string> = { ielts: "IELTS", toefl_ibt_2026: "TOEFL iBT", toefl_ibt_legacy: "TOEFL iBT", duolingo: "Duolingo English Test" };
/** IELTS and the new TOEFL scale have halves: 7 reads as "7.0", like on the score report. */
const score = (test: EnglishTest, value: number) => ((test === "ielts" || test === "toefl_ibt_2026") && Number.isInteger(value) ? value.toFixed(1) : String(value));

const PART_HINTS: Record<NonEssayPart, string> = {
  resume: "Check that it is ready and up to date.",
  achievements: "Check that your awards, competitions and leadership roles are listed.",
  portfolio: "Check that your project links work.",
  video: "Check the length and the topic on the official page.",
  exam: "Check the date and how to sign up on the official page.",
  interview: "Be ready in case the university invites you.",
};
const REQUIREMENT_WORD = { required: "required", recommended: "recommended", optional: "optional" } as const;
const ROUND = (round: string) => ut.rounds[round] ?? round.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const applicationCheckText = {
  metaTitle: "Application check | TopTierPrep AI",
  title: (university: string) => `Application check: ${university}`,
  /** spec 2.6 Part 4: the screen says this. */
  notAPrediction: "This check looks for missing parts and contradictions. It does not predict admission.",
  ownWork: studioText.ownWork,
  back: "Back to Studio",
  universityPage: "University page",
  statuses: { ready: "Ready", fix: "Fix", check: "Check yourself" } satisfies Record<LineStatus, string>,
  countsLabel: "Summary of this check",
  sections: {
    parts: "What you must send",
    essays: "Essays",
    tests: "Tests",
    story: "One story",
    deadline: "Deadline",
  } satisfies Record<CheckSection, string>,
  links: {
    openEssay: "Open the essay",
    startEssay: "Start this essay",
    profile: "Open your profile",
    university: "Open the university page",
  },
  story: {
    aiTitle: "From the AI check",
    button: "Check my story with AI",
    again: "Check again",
    pending: "Reading your essays and your activity list. This can take a minute.",
    none: "The AI found no contradiction, no story told twice and no strong activity that is left out.",
    stored: "Nothing changed since the last check, so this is the saved result.",
    busy: "The AI check is busy. The checks above still work. Try again in a few minutes.",
    unavailable: "The AI part of this check is not available yet. The checks above still work.",
    limit: (perDay: number) => `You used all ${n(perDay)} AI application checks for today. The checks above still work. Try again tomorrow.`,
    noEssays: "Save an essay for this university first. Then the AI can compare your essays with your activity list.",
    failed: "Something went wrong. Try again.",
  },
  signIn: {
    title: "Build your plan to check your application.",
    build: "Build my plan",
    signIn: "Sign in",
  },
  notFound: "We could not find this university.",
  error: "We could not load this check. Try again.",
  retry: "Try again",
  loading: "Loading your application check.",
  /** The "Check my application" link on each university of the Studio list (spec 2.6 Part 4: one button each). */
  link: {
    label: "Check my application",
    aria: (university: string) => `Check my application for ${university}`,
  },
} as const;

/** The error of the "Check my story with AI" answer (StudioError in src/services/essays-draft.ts, and the burst limit). */
export const applicationCheckErrors = {
  no_student: "Please sign in and build your plan first.",
  invalid: "We could not read this request. Reload the page and try again.",
  not_found: "We could not find this university.",
  failed: "Something went wrong. Try again.",
  too_fast: "You are going fast. Wait a minute and try again.",
} as const;

/** The words of a line's link, or null when the place has no page yet (the activity list). */
export function linkText(link: LineLink): string | null {
  switch (link.to) {
    case "essay":
      return link.essayId ? applicationCheckText.links.openEssay : applicationCheckText.links.startEssay;
    case "profile":
      return applicationCheckText.links.profile;
    case "university":
      return applicationCheckText.links.university;
    case "activities":
      return null;
  }
}

/** The message of one line (spec 2.6 Part 4 examples). */
export function checkLineText(line: CheckLine): string {
  switch (line.code) {
    case "essay_missing": {
      const name = essayName(line.essay);
      if (line.requirement === "required") return `${name}: missing.`;
      if (line.requirement === "recommended" || line.requirement === "optional") return `${name}: not started. It is ${line.requirement}.`;
      return `${name}: not started.`;
    }
    case "essay_draft":
      return line.saved === "checked" ? `${essayName(line.essay)}: checked, but not marked Final yet.` : `${essayName(line.essay)}: draft saved. Mark it Final when it is ready.`;
    case "essay_final":
      return `${essayName(line.essay)}: marked Final.`;
    case "essay_count_unknown":
      return `${KIND_PLURAL[line.part]}: how many the university asks for is ${studioText.notConfirmed}. Check your application. You have started ${n(line.started)}.`;
    case "parts_unknown":
      return `What this university asks you to send: ${studioText.notConfirmed}. Check the official page.`;
    case "part":
      return `${ut.parts[line.part] ?? line.part}: ${REQUIREMENT_WORD[line.requirement]}. ${PART_HINTS[line.part]}`;
    case "letters": {
      const name = line.requirement === "required" ? ut.parts.recommendation : `${ut.parts.recommendation} (${REQUIREMENT_WORD[line.requirement]})`;
      const count = line.count ? ` The university asks for ${n(line.count)}.` : "";
      if (line.task === "done") return `${name}: requested.${count}`;
      if (line.task === "open") return `${name}: on your roadmap, not done yet${line.due ? ` (due ${date(line.due)})` : ""}.${count}`;
      return `${name}: not requested yet.${count} Ask your teachers early.`;
    }
    case "limit": {
      const name = essayName(line.essay);
      if (line.limit == null) return `${name}: ${unitWord(line.unit, line.count)}. The limit is ${studioText.notConfirmed}. ${studioText.limit.enter}`;
      if (line.over) return `${name} is ${unitWord(line.unit, line.over)} over the limit of ${n(line.limit)}.`;
      return `${name}: ${n(line.count)} of ${unitWord(line.unit, line.limit)}${line.total ? " in total" : ""}.`;
    }
    case "ucas_short":
      return `${essayName(line.essay)}: answer ${line.answer} has ${plural(line.count, "character", "characters")}. The minimum is ${n(line.minimum)}.`;
    case "names": {
      const name = essayName(line.essay);
      if (!line.names.length) return line.ucas ? `${name}: no university is named.` : `${name}: no other university is named.`;
      const list = listWords(line.names);
      if (line.ucas) return `${name} names ${list}. One statement goes to all your choices. Do not name a university.`;
      return `${name} names ${list}. This application is for ${line.forName}.`;
    }
    case "topic": {
      const name = essayName(line.essay);
      if (line.covered === "covered") return `${name} covers ${line.topic}.`;
      if (line.covered === "partly") return `${name} covers ${line.topic} only in part.`;
      return `${name} does not cover ${line.topic}.`;
    }
    case "topics_unchecked":
      return `${essayName(line.essay)} must cover ${listWords(line.topics)}. Press Check my essay on the essay page to see what is covered.`;
    case "english": {
      const test = TEST_NAMES[line.test];
      const verb = line.policy === "required" ? "is needed" : "is recommended";
      const needed = line.need != null ? `${test} ${score(line.test, line.need)} ${verb}.` : `${test} ${verb}.`;
      if (line.have != null) return line.need != null ? `${needed} You have ${score(line.test, line.have)}.` : `${needed} The minimum is ${studioText.notConfirmed}. You have ${score(line.test, line.have)}.`;
      if (line.otherTest) return `${needed} Your English score is for another test or scale. Check that the university accepts it.`;
      return `${needed} You have not added a score yet.`;
    }
    case "sat": {
      // Test scores are written without a comma, like on the score report: 1350.
      const have = line.have != null ? ` You have ${line.have}.` : "";
      if (line.policy === "optional") return `SAT is optional.${have}`;
      if (line.policy === "unknown") return `SAT: whether it is needed is ${studioText.notConfirmed}.${have || " Check the official page."}`;
      const verb = line.policy === "required" ? "is needed" : "is recommended";
      const needed = line.need != null ? `SAT ${line.need} ${verb}.` : `SAT ${verb}.`;
      return `${needed}${have || " You have not added a score yet."}`;
    }
    case "tests_none":
      return `Test rules for this university: ${studioText.notConfirmed}. Check the official page.`;
    case "story_years":
    case "story_since":
      return `${essayName(line.essay)} says "${line.quote}", but ${line.activity} starts in ${line.startYear} in your activity list.`;
    case "story_role":
      return `${essayName(line.essay)} says ${line.essayRole} for ${line.activity}. Your activity list says ${line.listRole}.`;
    case "story_clear":
      return "The years and roles we can read in your essays match your activity list.";
    case "story_no_essays":
      return "Save an essay first. Then the check can compare your essays with your activity list.";
    case "activities_empty":
      return "Your activity list is empty, so the check cannot compare it with your essays.";
    case "deadline": {
      const time = line.time ? `, ${deadlineTime(line.time, line.timezone)}` : "";
      const parts = [`${studioText.deadline.daysLeft(line.daysLeft)}.`, `${ROUND(line.round)} deadline: ${date(line.date)}${time}.`];
      if (!line.time) parts.push(ut.page.checkTime);
      if (!line.yearConfirmed) parts.push("This date is from the last cycle. Check the official page.");
      return parts.join(" ");
    }
    case "deadline_unknown":
      return `Deadline: ${studioText.notConfirmed}. Check the official page.`;
    case "deadline_passed":
      return `The deadline for ${line.entryYear} entry has passed (${date(line.date)}).`;
    case "ai_contradiction":
      return `${essayName(line.essay)}: ${line.text}`;
    case "ai_same_story":
      return `${listWords(line.essays.map(essayName))}: ${line.text}`;
    case "ai_not_mentioned":
      return line.text;
  }
}
