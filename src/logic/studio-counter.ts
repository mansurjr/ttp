// The live counter bar under the editor (spec 2.6 Part 1 "a live counter bar"). Pure. It counts exactly like the
// instant length check (essay-checks.ts), so the bar and the check never disagree.
import { UCAS_RULES, type EssayKind, type LimitUnit } from "./essay-kinds";
import { countCharacters, countWords } from "./essay-text";

export interface CounterLimit {
  value: number;
  unit: LimitUnit;
}

/** One UCAS answer against its minimum (spec 5.6: at least 350 characters each). */
export interface AnswerCounter {
  count: number;
  minimum: number;
  /** Characters still missing to reach the minimum, 0 when it is reached. */
  short: number;
}

export interface CounterState {
  unit: LimitUnit;
  count: number;
  /** null = Not confirmed: the bar shows the count only. */
  limit: number | null;
  /** How far over the limit, 0 when inside it. */
  over: number;
  /** The share of the limit used, from 0 to 1, for the bar. null without a limit. */
  share: number | null;
  /** UCAS only: each answer against its minimum. */
  answers: AnswerCounter[] | null;
}

const share = (count: number, limit: number) => (limit > 0 ? Math.min(1, count / limit) : 1);

/** The counter for the texts of the answers (one, or three for UCAS) against the limit. */
export function counterState(kind: EssayKind, texts: readonly string[], limit: CounterLimit | null): CounterState {
  if (kind === "ucas") {
    // A UCAS statement always counts characters with spaces against the UCAS total (spec 5.6).
    const answers = texts.map((text) => {
      const count = countCharacters(text);
      return { count, minimum: UCAS_RULES.answerMinCharacters, short: Math.max(0, UCAS_RULES.answerMinCharacters - count) };
    });
    const count = answers.reduce((sum, a) => sum + a.count, 0);
    const max = UCAS_RULES.totalMaxCharacters;
    return { unit: "characters", count, limit: max, over: Math.max(0, count - max), share: share(count, max), answers };
  }
  const text = texts.join("\n");
  const unit = limit?.unit ?? "words";
  const count = unit === "words" ? countWords(text) : countCharacters(text);
  if (!limit) return { unit, count, limit: null, over: 0, share: null, answers: null };
  return { unit, count, limit: limit.value, over: Math.max(0, count - limit.value), share: share(count, limit.value), answers: null };
}
