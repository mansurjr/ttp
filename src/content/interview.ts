// Text and the question bank of Interview practice. Short sentences for a student with IELTS 5.5 (spec 3.4).
// The logic (src/logic/interview.ts) picks questions and counts words; the words are here.
// The student writes, the AI checks: no text on this page offers to write or improve an answer.

export const INTERVIEW_GROUPS = ["about_you", "why_us", "activities", "future"] as const;
export type InterviewGroup = (typeof INTERVIEW_GROUPS)[number];

export interface InterviewQuestion {
  /** Stable ID: the server finds the question text by it, so the browser never sends question text. */
  id: string;
  group: InterviewGroup;
  text: string;
}

export const INTERVIEW_QUESTIONS: readonly InterviewQuestion[] = [
  { id: "you-1", group: "about_you", text: "Tell me about yourself." },
  { id: "you-2", group: "about_you", text: "How would your friends describe you?" },
  { id: "you-3", group: "about_you", text: "What is something you changed your mind about?" },
  { id: "you-4", group: "about_you", text: "What do you do in your free time?" },
  { id: "you-5", group: "about_you", text: "Tell me about a book, film or idea that stayed with you." },
  { id: "why-1", group: "why_us", text: "Why do you want to study at this university?" },
  { id: "why-2", group: "why_us", text: "Why did you choose this major?" },
  { id: "why-3", group: "why_us", text: "What will you bring to our student community?" },
  { id: "why-4", group: "why_us", text: "Why do you want to study abroad?" },
  { id: "why-5", group: "why_us", text: "What other universities are you thinking about, and why?" },
  { id: "act-1", group: "activities", text: "Tell me about an activity that matters to you." },
  { id: "act-2", group: "activities", text: "Tell me about a challenge you faced and what you did." },
  { id: "act-3", group: "activities", text: "Tell me about a time you worked in a team." },
  { id: "act-4", group: "activities", text: "Tell me about a time you failed. What did you learn?" },
  { id: "act-5", group: "activities", text: "What is an achievement you are proud of?" },
  { id: "fut-1", group: "future", text: "Where do you see yourself in ten years?" },
  { id: "fut-2", group: "future", text: "What problem in the world would you like to help solve?" },
  { id: "fut-3", group: "future", text: "How will this degree help your plans?" },
  { id: "fut-4", group: "future", text: "What will you do if your first plan does not work?" },
  { id: "fut-5", group: "future", text: "Do you have any questions for us?" },
];

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

export type InterviewError =
  | "no_student" | "bad_input" | "too_short" | "too_long" | "write_for_me" | "too_fast" | "limit" | "unavailable"
  | "not_configured" | "busy" | "format";

export const interviewText = {
  metaTitle: "Interview practice",
  title: "Interview practice",
  pageName: "Interview practice",
  /** The one rule, on every screen of this page. */
  ownWork: "You write the answer. The AI only gives feedback. It does not write answers for you.",
  notAPrediction: "This is practice feedback. It does not predict admission.",

  groups: {
    all: "All questions",
    about_you: "About you",
    why_us: "Why this university or major",
    activities: "Activities and challenges",
    future: "Your future",
  } satisfies Record<InterviewGroup | "all", string>,
  groupsLabel: "Question group",

  question: (index: number, total: number) => `Question ${index} of ${total}`,
  answerLabel: "Your answer",
  answerHint: "Write what you would say out loud. Use a real example.",
  words: (count: number) => plural(count, "word", "words"),
  sentences: (count: number) => plural(count, "sentence", "sentences"),
  tooShort: (min: number) => `Write at least ${plural(min, "word", "words")}.`,
  tooLong: (max: number) => `Keep it under ${plural(max, "word", "words")}. Interview answers are short.`,

  check: "Check my answer",
  checking: "Checking…",
  next: "Next question",
  newSet: "New set of questions",
  done: "You finished this set.",

  feedback: {
    title: "Feedback",
    strengths: "What works",
    missing: "What is missing",
    clarity: "Clarity",
    followUp: "An interviewer may ask next",
    none: "Nothing to add here.",
  },

  errors: {
    no_student: "Build your plan first.",
    bad_input: "Something is wrong with this answer. Reload the page and try again.",
    too_short: "Your answer is too short to check. Add a real example.",
    too_long: "Your answer is too long. Make it shorter and try again.",
    write_for_me: "I can't write answers for you. Write your own answer, and I will give feedback on it.",
    too_fast: "Too many checks at once. Wait a minute and try again.",
    limit: "You used all checks for today. Try again tomorrow.",
    unavailable: "We could not check your answer right now. Try again later.",
    not_configured: "The AI check is not available right now.",
    busy: "The AI is busy. Try again in a minute.",
    format: "The AI gave an answer we could not use. Try again.",
  } satisfies Record<InterviewError, string>,
} as const;
