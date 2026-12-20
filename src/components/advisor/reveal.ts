import type { AdvisorAnswerView } from "./types";

export const WORD_MS = 45;
const MAX_TEXT_STEPS = 72;
const SECTION_MS = 160;

// Reveal only the checked message (spec 6.5). Keep whitespace and list markers with their words.
export function answerTimeline(answer: AdvisorAnswerView) {
  const message = answer.message ?? "";
  const ends = Array.from(message.matchAll(/(?:[-*•][ \t]+)?\S+\s*/gu), (word) => word.index + word[0].length);
  const steps = Math.min(ends.length, MAX_TEXT_STEPS);
  const textMs = Math.max(0, steps - 1) * WORD_MS;
  const warnings = answer.warnings.length ? 1 : 0;
  const afterCards = warnings + answer.cards.length;
  const afterTasks = afterCards + answer.tasks.length;
  const duration = textMs + (afterTasks + (answer.followUps.length ? 1 : 0)) * SECTION_MS;

  return {
    duration,
    at(ms: number): AdvisorAnswerView {
      if (ms >= duration) return answer;
      const step = Math.floor(ms / WORD_MS) + 1;
      const sections = Math.max(0, Math.floor((ms - textMs) / SECTION_MS));
      return {
        ...answer,
        message: step < steps ? message.slice(0, ends[Math.ceil(step * ends.length / steps) - 1]) : answer.message,
        warnings: sections > 0 ? answer.warnings : [],
        cards: answer.cards.slice(0, Math.max(0, sections - warnings)),
        tasks: answer.tasks.slice(0, Math.max(0, sections - afterCards)),
        followUps: [],
      };
    },
  };
}
