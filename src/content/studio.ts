// Text for the Application Studio, Essay Studio part (spec 2.6, 6.8). Short sentences for a student with IELTS 5.5
// (spec 3.4). The logic returns codes and numbers; the words are here.
import { number as n, plural } from "@/lib/format";
import type { InstantCheck, Severity } from "@/logic/essay-checks";
import type { EssayFocus, EssayKind, LimitUnit } from "@/logic/essay-kinds";
import type { Level, RubricPointId } from "@/logic/essay-rubric";
import type { EssayStatus } from "@/logic/studio-list";
import type { MarkTone, PanelTab } from "@/logic/studio-marks";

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
    specific_details: { name: "Specific details", needsWork: "General sentences, for example \"I learned a lot\"", strong: "Concrete moments, names and numbers from the student's own experience" },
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
    practice: "Saved practice feedback for this sample. No daily check used.",
    practiceDraft: "Fictional practice draft with intentional mistakes. Check it to see saved feedback. Editing the text or changing its type uses the normal checker.",
    busy: "The AI check is busy. The instant checks above still work. Try again in a few minutes.",
    format: "We couldn't verify the AI feedback. Your draft is unchanged. Run the check again to get a fresh review.",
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

const words = (unit: LimitUnit, count: number) => unitWord(unit, count);

/** Text of the Studio screens: the essay list, the editor, the check panel and the versions (spec 2.6 Part 1). */
export const studioUi = {
  metaTitle: "Studio | TopTierPrep AI",
  title: "Studio",
  pageName: "the Studio",
  error: { title: "The Studio could not open", text: "Your saved essays are safe. Try again.", retry: "Try again" },
  notFound: { title: "We could not find this essay.", back: "All essays" },

  list: {
    title: "Your essays",
    empty: "No essays yet. Choose universities in Matches, and the essays they ask for show here.",
    openMatches: "Open Matches",
    otherEssays: "Other essays",
    universityPage: (name: string) => `${name}: university page`,
    open: "Open",
    start: "Start",
    rowName: (kind: string, slot: number, many: boolean) => (many || slot > 1 ? `${kind} ${slot}` : kind),
    progress: (count: number, limit: number | null, unit: LimitUnit) =>
      limit == null ? `${words(unit, count)}. Limit: ${studioText.notConfirmed}` : `${n(count)} of ${words(unit, limit)}`,
    limitOnly: (limit: number | null, unit: LimitUnit | null) => (limit == null || !unit ? `Limit: ${studioText.notConfirmed}` : `Limit: ${words(unit, limit)}`),
    summaryLabel: "Essays by status",
    add: { title: "Start another essay", kind: "Kind of essay", university: "University", none: "No university", submit: "Start writing" },
  },

  editor: {
    back: "All essays",
    question: "The question from your application",
    questionFor: (answer: number) => `Question ${answer} from your application`,
    questionPlaceholder: "Paste the question here.",
    officialPage: "Open the official page",
    newTab: "opens in a new tab",
    label: "Your essay",
    labelFor: (answer: number) => `Answer ${answer}`,
    placeholder: "Start writing here.",
    note: "Formatting is for drafting only. Most application forms keep plain text.",
    toolbar: "Formatting",
    bold: "Bold",
    italic: "Italic",
    bullets: "Bullet list",
    undo: "Undo",
    redo: "Redo",
    loading: "Opening the editor…",
    kind: "Kind of essay",
    focus: "What the question is about",
    title: "Name of this essay (optional)",
    ownLimit: "Limit from your application",
    ownLimitUnit: "Counted in",
    units: { words: "Words", characters: "Characters" } satisfies Record<LimitUnit, string>,
    topics: "This statement must cover",
    check: "Check my essay",
    checking: "Checking your essay…",
    save: "Save version",
    saving: "Saving…",
    unsaved: "Changes not saved as a version yet.",
    saved: (number: number, checked: boolean) => `Version ${n(number)} saved.${checked ? " Its check was saved with it." : ""}`,
    final: "Mark as final",
    isFinal: "You marked this essay as final.",
    remove: "Delete this essay",
    removeTitle: "Delete this essay?",
    removeConfirm: "Delete this essay and all its versions? This cannot be undone.",
    cancel: "Cancel",
    tooFast: "You are going fast. Wait a minute and try again.",
    tooLongToSave: "This text is too long to save. Shorten it first.",
  },

  local: {
    restored: "We brought back your unsaved changes from this browser.",
    found: (when: string) => `This browser has unsaved changes from ${when}.`,
    restore: "Bring them back",
    discard: "Discard them",
  },

  counter: {
    label: "Length",
    of: (count: number, limit: number, unit: LimitUnit) => `${n(count)} of ${words(unit, limit)}`,
    over: (over: number, unit: LimitUnit) => `Over the limit. Cut ${words(unit, over)}.`,
    inside: "Inside the limit.",
    noLimit: (count: number, unit: LimitUnit) => `${words(unit, count)}. Limit: ${studioText.notConfirmed}.`,
    answer: (answer: number, count: number, minimum: number) =>
      `Answer ${answer}: ${plural(count, "character", "characters")}${count < minimum ? `. The minimum is ${n(minimum)}.` : ""}`,
    nowOver: "You are over the limit.",
    nowInside: "You are inside the limit again.",
  },

  marks: {
    status: (kind: string, text: string) => `${kind}: ${text}`,
    open: "Open the comment",
    next: "Next marked words",
    previous: "Previous marked words",
    none: "No marked words.",
    tones: {
      fix: "Fix", check: "Check this", style: "Style", comment: "Comment", strength: "Strength",
      language: "Language", fact: "Facts", evidence: "Evidence",
    } satisfies Record<MarkTone, string>,
  },

  panel: {
    title: "Your check",
    open: "See the check",
    close: "Close the check",
    tabs: { overview: "Overview", comments: "Comments", language: "Language", facts: "Facts" } satisfies Record<PanelTab, string>,
    tabCount: (label: string, count: number) => `${label}, ${plural(count, "item", "items")}`,
    none: "Press Check my essay to get levels, comments and fixes.",
    stale: "You changed the text after this check. Press Check my essay again to update it.",
    quick: "Quick checks",
    severity: { fix: "Fix", check: "Check", info: "Info", ok: "OK" } satisfies Record<Severity, string>,
    showInText: "Show in text",
    answersQuestion: "Does it answer the question?",
    answers: { yes: "Yes", partly: "Partly", no: "No" },
    missing: "Not answered yet",
    points: "Rubric points",
    evidence: "From your text",
    fixes: "Top 3 fixes",
    askYourself: "Ask yourself",
    rubric: "See the rubric",
    rubricLow: "Needs work",
    rubricHigh: "Strong",
    commentKinds: {
      question: "Question", problem: "Problem", strength: "Strength", cliche: "Cliché", generic: "Generic sentence", unclear: "Unclear",
    },
    anyUniversityTitle: "True for any university",
    noComments: "No comments on this draft.",
    wrong: "Wrong",
    right: "Right",
    rule: "Rule",
    accept: "Accept",
    ignore: "Ignore",
    accepted: "Accepted.",
    ignored: "Ignored.",
    changed: "These words changed after the check. Fix them yourself.",
    noLanguage: "No spelling or grammar mistakes found.",
    profile: "Differs from your profile",
    cannotVerify: "We cannot confirm this",
    topics: "Required topics",
    topicStatus: { covered: "Covered", partly: "Partly covered", missing: "Missing" },
    topicNotChecked: "Not checked",
    noFacts: "No differences found.",
    report: "This comment is wrong",
    reported: "Reported",
    done: (fixes: number, comments: number, language: number) =>
      `Check finished: ${plural(fixes, "fix", "fixes")}, ${plural(comments, "comment", "comments")}, ${plural(language, "language mistake", "language mistakes")}.`,
  },

  versions: {
    title: "Versions",
    empty: "No saved versions yet. Press Save version to keep one.",
    name: (number: number) => `Version ${n(number)}`,
    notChecked: "Not checked",
    checked: "Checked",
    open: "Open",
    openNamed: (number: number) => `Open version ${n(number)}`,
    openTitle: (number: number) => `Open version ${n(number)}?`,
    openConfirm: (number: number) => `Open version ${n(number)}? The unsaved text in the editor will be replaced.`,
    opened: (number: number) => `Version ${n(number)} is in the editor.`,
    inEditor: "In the editor",
  },
} as const;
