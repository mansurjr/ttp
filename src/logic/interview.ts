// Interview practice: which questions to ask and how long an answer is. Pure, so the server and the screen
// pick the same questions from the same seed (no hydration mismatch, no random call on render).
import { INTERVIEW } from "@/config/settings";
import { INTERVIEW_QUESTIONS, type InterviewGroup, type InterviewQuestion } from "@/content/interview";
import { countWords, sentenceSpans } from "@/logic/essay-text";

export type InterviewGroupFilter = InterviewGroup | "all";

/** FNV-1a: a stable number from any seed text. */
function hash(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded random, enough to shuffle 20 questions. */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** n questions of the group (or of all groups), in an order fixed by the seed. Never more than the bank has. */
export function pickQuestions(
  groupFilter: InterviewGroupFilter,
  seed: string | number,
  n: number = INTERVIEW.questionsPerSession,
  bank: readonly InterviewQuestion[] = INTERVIEW_QUESTIONS,
): InterviewQuestion[] {
  const pool = bank.filter((q) => groupFilter === "all" || q.group === groupFilter);
  const random = seededRandom(hash(`${groupFilter}|${seed}`));
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, Math.max(0, Math.floor(n)));
}

export function findQuestion(id: string, bank: readonly InterviewQuestion[] = INTERVIEW_QUESTIONS): InterviewQuestion | null {
  return bank.find((q) => q.id === id) ?? null;
}

export interface AnswerStats {
  words: number;
  sentences: number;
  tooShort: boolean;
  tooLong: boolean;
}

export function answerStats(text: string): AnswerStats {
  const words = countWords(text);
  return {
    words,
    sentences: words ? sentenceSpans(text).length : 0,
    tooShort: words < INTERVIEW.answerMinWords,
    tooLong: words > INTERVIEW.answerMaxWords,
  };
}
