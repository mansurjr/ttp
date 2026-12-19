// The AI advisor (spec F9, 6.2): a chat that works with this student's data through server-side tools.
// The page only needs to know there is a student; every question goes to POST /api/advisor.
import type { Metadata } from "next";
import { ADVISOR } from "@/ai/config";
import { AdvisorChat } from "@/components/advisor/chat";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { PageHeader } from "@/components/ui/surface";
import { advisorText as a } from "@/content/advisor";
import { getStudent } from "@/services/student";

export const metadata: Metadata = { title: a.metaTitle };

export default async function AdvisorPage() {
  const student = await getStudent();
  if (!student) return <StartPlanPrompt page="advisor" />;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader title={a.title} art="chat" />
      <AdvisorChat
        limits={{ questionMaxChars: ADVISOR.questionMaxChars, historyTurns: ADVISOR.historyTurns, historyTurnMaxChars: ADVISOR.historyTurnMaxChars }}
      />
    </div>
  );
}
