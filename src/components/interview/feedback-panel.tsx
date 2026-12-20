// The checked AI feedback on one answer. Every line is plain text from the server guards (src/ai/interview-check.ts);
// React escapes it, so nothing the model or the student wrote is read as HTML.
import type { InterviewFeedback } from "@/ai/interview-check";
import { interviewText } from "@/content/interview";

const F = interviewText.feedback;

function Group({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-sm font-semibold text-navy">{title}</h4>
      {items.length ? (
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
          {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : (
        <p className="text-sm text-muted">{F.none}</p>
      )}
    </div>
  );
}

export function FeedbackPanel({ feedback }: { feedback: InterviewFeedback }) {
  return (
    <section aria-labelledby="interview-feedback" className="space-y-4 rounded-xl bg-page p-4">
      <h3 id="interview-feedback" className="font-display text-lg font-semibold text-navy">{F.title}</h3>
      <Group title={F.strengths} items={feedback.strengths} />
      <Group title={F.missing} items={feedback.missing} />
      <Group title={F.clarity} items={feedback.clarity} />
      <div className="space-y-1.5 rounded-xl bg-info-soft p-3">
        <h4 className="text-sm font-semibold text-navy">{F.followUp}</h4>
        <p className="text-sm text-ink">{feedback.followUpQuestion}</p>
      </div>
      <p className="text-sm text-muted">{interviewText.notAPrediction}</p>
    </section>
  );
}
