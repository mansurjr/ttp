// One interview question: its number in the set, its group and the question itself. Presentational.
import { interviewText } from "@/content/interview";
import type { InterviewQuestion } from "@/content/interview";

export function QuestionCard({ question, index, total }: { question: InterviewQuestion; index: number; total: number }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-muted">
        {interviewText.question(index, total)} · {interviewText.groups[question.group]}
      </p>
      <h2 id="interview-question" className="font-display text-xl font-semibold text-navy">{question.text}</h2>
    </div>
  );
}
