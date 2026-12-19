// The AI advisor (spec F9, 6.2): chat UI adapted from dsat_front with server-side verified tools.
// Every question goes to POST /api/advisor; this page only passes the student's first name and input limits.
import type { Metadata } from "next";
import "./advisor-motion.css";
import { ADVISOR } from "@/ai/config";
import { AdvisorChat } from "@/components/advisor/chat";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { advisorText as a } from "@/content/advisor";
import { getStudent } from "@/services/student";

export const metadata: Metadata = { title: a.metaTitle };

export default async function AdvisorPage() {
  const student = await getStudent();
  if (!student) return <StartPlanPrompt page="advisor" />;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] w-full max-w-3xl flex-col">
      <h1 className="sr-only">{a.title}</h1>
      <AdvisorChat
        firstName={student.firstName}
        limits={{ questionMaxChars: ADVISOR.questionMaxChars, historyTurns: ADVISOR.historyTurns, historyTurnMaxChars: ADVISOR.historyTurnMaxChars }}
      />
    </div>
  );
}
