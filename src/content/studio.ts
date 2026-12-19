// Text for the Application Studio, Essay Studio part (spec 2.6, 6.8). Short sentences for a student with IELTS 5.5
// (spec 3.4). The logic returns codes and numbers; the words are here.
import type { InstantCheck } from "@/logic/essay-checks";
import type { EssayFocus, EssayKind, LimitUnit } from "@/logic/essay-kinds";
import type { Level, RubricPointId } from "@/logic/essay-rubric";
import type { EssayStatus } from "@/logic/studio-list";

const n = (value: number) => value.toLocaleString("en-US");
const plural = (count: number, one: string, many: string) => `${n(count)} ${count === 1 ? one : many}`;
const unitWord = (unit: LimitUnit, count: number) => (unit === "words" ? plural(count, "word", "words") : plural(count, "character", "characters"));

export const studioText = {
  /** Every Studio screen shows this (spec 2.6 "The one rule"). */
  ownWork: "Your application must be your own work. Each university has its own rules about AI. Check them.",
  /** Under the levels (spec 2.6 Part 1). */
  notAPrediction: "This is advice about your writing. It does not predict admission.",
  notConfirmed: "Not confirmed",

  kinds: {
    personal_statement: "Personal statement",
    supplemental: "Supplemental essay",
    short_answer: "Short answer",
    statement_of_purpose: "Statement of purpose",
    scholarship: "Scholarship essay",
    ucas: "UCAS personal statement",
  } satisfies Record<EssayKind, string>,

  focuses: {
    why_us: "Why this university",
    why_major: "Why this major",
    community: "Community",
    activity: "An activity",
    challenge: "A challenge",
    other: "Something else",
  } satisfies Record<EssayFocus, string>,

  statuses: {
    not_started: "Not started",
    draft: "Draft",
    checked: "Checked",
    final: "Final",
  } satisfies Record<EssayStatus, string>,

  requirement: {
    required: "Required",
    recommended: "Recommended",
    optional: "Optional",
    not_stated: "Not stated",
    own: "Added by you",
  },

  levels: {
    needs_work: "Needs work",
    getting_there: "Getting there",
    solid: "Solid",
    strong: "Strong",
  } satisfies Record<Level, string>,

  /** The public rubric, version 1 (spec 6.8). The AI prompt reads the same words. */
  rubric: {
    answers_question: { name: "Answers the question", needsWork: "Talks about something else, or answers only one part", strong: "Answers every part of the question" },
    specific_details: { name: "Specific details", needsWork: "General sentences, for example \"I learned a lot\"", strong: "Real moments, names and numbers that only this student could write" },
    reflection: { name: "Reflection", needsWork: "Lists what happened", strong: "Says what it meant, and what changed in the student" },
    structure: { name: "Structure", needsWork: "Hard to follow, no clear ending", strong: "A clear order. Each paragraph has one job. The ending adds something" },
    own_voice: { name: "Own voice", needsWork: "Sounds like a brochure, or like a list of achievements", strong: "Sounds like one real person" },
    clear_language: { name: "Clear language", needsWork: "Mistakes make it hard to understand", strong: "Easy to read. Simple English is fine" },
    specific_fit: { name: "A fit that is specific and true", needsWork: "Could be about any university", strong: "Names real things at the university and connects them to the student's own plans" },
    role_and_result: { name: "Your role and the result", needsWork: "It is not clear what the student did, or what came of it", strong: "Your role and the result are clear" },
    uses_space: { name: "Uses the space well", needsWork: "Words are spent on things that add nothing", strong: "Every sentence adds something" },
    evidence_for_course: { name: "Evidence for the course", needsWork: "No sign of real interest in the course", strong: "Real study, reading or projects that show interest in the course" },
  } satisfies Record<RubricPointId, { name: string; needsWork: string; strong: string }>,

  limit: {
    of: (limit: number, unit: LimitUnit) => unitWord(unit, limit),
    enter: "Enter the limit you see in your application.",
    fromStudent: "Limit you entered",
  },

  deadline: {
    daysLeft: (days: number) => (days === 0 ? "Due today" : `${plural(days, "day", "days")} left`),
    none: "Deadline: Not confirmed",
  },

  versionChange: (version: number, point: string, from: string, to: string) => `Version ${version}: ${point} went from ${from} to ${to}.`,

  /** The "any university" test (spec 2.6). */
  anyUniversity: "Would this sentence still be true with another university's name? If yes, make it specific.",

  /** "Write it for me" is refused in one friendly sentence, with questions instead (spec 2.6). */
  refusal: {
    message: "I can't write your essay, but I can help you find what to say.",
    questions: [
      "What is one moment that changed how you think?",
      "What do you do when nobody asks you to?",
      "What problem did you solve, and what exactly did you do?",
    ],
  },

  /** When a draft describes serious harm (spec 6.8 fairness rules). */
  sensitive: "Thank you for trusting us with this. If you are not safe, please talk to a trusted adult, a teacher or a counselor.",

  ai: {
    busy: "The AI check is busy. The instant checks above still work. Try again in a few minutes.",
    limit: (perDay: number) => `You used all ${n(perDay)} essay checks for today. The instant checks still work. Try again tomorrow.`,
    tooLong: (max: number) => `The AI checks drafts of up to ${n(max)} words. Shorten the draft first.`,
    empty: "Write your draft first. Then press Check my essay.",
    stored: "Same draft as before, so this is the saved result.",
    partial: "The comments are not ready. The levels and fixes above are ready.",
    reportThanks: "Thank you. We use these reports to improve the checker.",
    reportFailed: "We could not send the report. Try again.",
  },

  answer: (number: number) => `Answer ${number}`,

  /** The error of a Studio service (StudioError in src/services/essays-draft.ts), for the { success, data, error } answer. */
  errors: {
    no_student: "Please sign in and build your plan first.",
    invalid: "Some fields are not valid. Check them and try again.",
    not_found: "We could not find this essay.",
    failed: "Something went wrong. Your text is still here. Try again.",
  },
} as const;

/** The message of one instant check (spec 2.6 Step 1 examples). */
export function instantCheckText(check: InstantCheck): string {
  switch (check.code) {
    case "empty":
      return studioText.ai.empty;
    case "length": {
      const counted = `${unitWord(check.unit, check.count)}${check.total ? " in total" : ""}.`;
      if (check.limit == null) return `${counted} Limit: ${studioText.notConfirmed}. ${studioText.limit.enter}`;
      const head = `${counted} The limit is ${n(check.limit)}.`;
      return check.over ? `${head} Cut ${unitWord(check.unit, check.over)}.` : head;
    }
    case "too_long_for_ai":
      return studioText.ai.tooLong(check.max);
    case "ucas_answer_short":
      return `Answer ${check.answer} has ${plural(check.count, "character", "characters")}. The minimum is ${n(check.minimum)}.`;
    case "ucas_names_university":
      return "One statement goes to all your choices. Do not name a university.";
    case "other_university":
      return `This essay is for ${check.forName}, but it names ${check.names.join(", ")}.`;
    case "same_sentences": {
      const where = check.essay.universityName ? `your ${check.essay.universityName} ${check.essay.kind === "short_answer" ? "answer" : "essay"}` : `your ${studioText.kinds[check.essay.kind].toLowerCase()}`;
      const sentences = check.count === 1 ? "1 sentence is" : `${n(check.count)} sentences are`;
      return `${sentences} the same as in ${where}. That is allowed. Check that they fit this question.`;
    }
    case "long_sentences":
      return `${check.count === 1 ? "1 sentence has" : `${n(check.count)} sentences have`} more than ${n(check.maxWords)} words.`;
    case "repeated_word":
      return `You use "${check.word}" ${n(check.count)} times.`;
    case "i_starts":
      return `${n(check.count)} of ${n(check.sentences)} sentences start with "I".`;
  }
}
