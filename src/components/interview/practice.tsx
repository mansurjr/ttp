"use client";
// The practice screen: group filter, one question at a time, the student's own answer with a live word count,
// Check my answer, the feedback and Next question. The answers stay in this browser tab only; nothing is saved.
// No moving animations: states change in place.
import { useMemo, useRef, useState, useTransition } from "react";
import { checkInterviewAnswer } from "@/app/(app)/interview/actions";
import type { InterviewFeedback } from "@/ai/interview-check";
import { TextareaField } from "@/components/ui/field";
import { BUTTON, PANEL } from "@/components/ui/surface";
import { INTERVIEW } from "@/config/settings";
import { INTERVIEW_GROUPS, interviewText as T } from "@/content/interview";
import { answerStats, pickQuestions, type InterviewGroupFilter } from "@/logic/interview";
import { FeedbackPanel } from "./feedback-panel";
import { QuestionCard } from "./question-card";

type Result = { feedback: InterviewFeedback } | { error: string };

const FILTERS: readonly InterviewGroupFilter[] = ["all", ...INTERVIEW_GROUPS];
const CHIP = "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue";

export function InterviewPractice({ seed }: { seed: string }) {
  const [group, setGroup] = useState<InterviewGroupFilter>("all");
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, Result>>({});
  const [pending, startTransition] = useTransition();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const questions = useMemo(() => pickQuestions(group, `${seed}|${round}`), [group, seed, round]);
  const question = questions[index] ?? null;
  const answer = question ? (answers[question.id] ?? "") : "";
  const stats = answerStats(answer);
  const result = question ? results[question.id] : undefined;

  const restart = (nextGroup: InterviewGroupFilter, nextRound: number) => {
    setGroup(nextGroup);
    setRound(nextRound);
    setIndex(0);
  };

  const check = () => {
    if (!question || stats.tooShort || stats.tooLong) return;
    const id = question.id;
    startTransition(async () => {
      const reply = await checkInterviewAnswer({ questionId: id, answer });
      setResults((r) => ({ ...r, [id]: reply.success ? { feedback: reply.data } : { error: reply.error } }));
    });
  };

  const next = () => {
    setIndex((i) => i + 1);
    textareaRef.current?.focus();
  };

  // The count hint: a warning only once the student has started writing.
  const countNote = stats.tooLong ? T.tooLong(INTERVIEW.answerMaxWords) : stats.words > 0 && stats.tooShort ? T.tooShort(INTERVIEW.answerMinWords) : null;

  return (
    <div className="space-y-6">
      <div role="group" aria-label={T.groupsLabel} className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={group === f}
            onClick={() => restart(f, round)}
            className={`${CHIP} ${group === f ? "border-blue bg-info-soft text-blue" : "border-line bg-card text-navy hover:border-blue"}`}
          >
            {T.groups[f]}
          </button>
        ))}
      </div>

      <section aria-labelledby="interview-question" className={`${PANEL} space-y-5`}>
        {question ? (
          <>
            <QuestionCard question={question} index={index + 1} total={questions.length} />
            <div className="space-y-1.5">
              <TextareaField
                key={question.id}
                label={T.answerLabel}
                hint={T.answerHint}
                value={answer}
                rows={8}
                maxLength={INTERVIEW.answerMaxWords * 20}
                textareaRef={textareaRef}
                onChange={(value) => setAnswers((a) => ({ ...a, [question.id]: value }))}
              />
              <p className="text-sm text-muted">
                {T.words(stats.words)} · {T.sentences(stats.sentences)}
                {countNote ? <span className="ml-1 font-medium text-warn">{countNote}</span> : null}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={check} disabled={pending || stats.tooShort || stats.tooLong} className={`${BUTTON.primary} disabled:opacity-60`}>
                {pending ? T.checking : T.check}
              </button>
              <button type="button" onClick={next} disabled={pending} className={`${BUTTON.secondary} disabled:opacity-60`}>
                {T.next}
              </button>
            </div>
            {result && "error" in result ? <p role="alert" className="text-sm font-medium text-bad">{result.error}</p> : null}
            {result && "feedback" in result ? <FeedbackPanel feedback={result.feedback} /> : null}
          </>
        ) : (
          <div className="space-y-4">
            <p className="text-base text-ink">{T.done}</p>
            <button type="button" onClick={() => restart(group, round + 1)} className={BUTTON.primary}>{T.newSet}</button>
          </div>
        )}
      </section>
    </div>
  );
}
