// Interview practice: the student answers common admission interview questions in writing, and the AI gives
// feedback only (it never writes an answer). The first set of questions comes from a seed made here, so the server
// and the browser show the same questions.
import type { Metadata } from "next";
import { InterviewPractice } from "@/components/interview/practice";
import { InterviewStartPrompt } from "@/components/interview/interview-start-prompt";
import { PageHeader } from "@/components/ui/surface";
import { interviewText } from "@/content/interview";
import { getStudent, todayIso } from "@/services/student";

export const metadata: Metadata = { title: interviewText.metaTitle };

export default async function InterviewPage() {
  const student = await getStudent();
  if (!student) return <InterviewStartPrompt />;

  return (
    <div className="space-y-8">
      <PageHeader title={interviewText.title} art="chat" />
      <p className="text-sm text-muted">{interviewText.ownWork}</p>
      {/* A new set each day; "New set of questions" moves the seed on in the browser. */}
      <InterviewPractice seed={todayIso(student.timeZone)} />
    </div>
  );
}
