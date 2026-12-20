// The AI advisor (spec F9, 6.2): full split-panel chat layout ported from dsat_front
// (left conversation sidebar + right chat canvas) with persistent history in Supabase conversations + messages.
import type { Metadata } from "next";
import { z } from "zod";
import "./advisor-motion.css";
import { ADVISOR } from "@/ai/config";
import { AdvisorChat } from "@/components/advisor/chat";
import { CurrencyProvider } from "@/components/ui/display-currency";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { advisorText as a } from "@/content/advisor";
import { currencyFor, USD } from "@/lib/format";
import { loadRates } from "@/services/catalog";
import { listConversations, loadConversationMessages } from "@/services/advisor-history";
import { getStudent } from "@/services/student";

export const metadata: Metadata = { title: a.metaTitle };

const UuidParam = z.uuid();

export default async function AdvisorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const student = await getStudent();
  if (!student) return <StartPlanPrompt page="advisor" />;

  const params = await searchParams;
  const rawC = Array.isArray(params.c) ? params.c[0] : params.c;
  const requestedId = rawC && UuidParam.safeParse(rawC).success ? rawC : null;

  const code = student.input.budget.currency;
  const [conversations, initialMessages, currency] = await Promise.all([
    listConversations(student.profileId),
    requestedId ? loadConversationMessages(student.profileId, requestedId) : Promise.resolve(null),
    code === "USD" ? USD : loadRates().then(({ rates, dates }) => currencyFor(code, rates, dates)).catch(() => USD),
  ]);

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.5rem-var(--bottom-bar,0px))] lg:h-[calc(100dvh-4rem)] min-h-[540px] w-full max-w-[1280px] flex-col">
      <h1 className="sr-only">{a.title}</h1>
      <CurrencyProvider currency={currency}>
        <AdvisorChat
          firstName={student.firstName}
          initialConversations={conversations}
          initialConversationId={initialMessages ? requestedId : null}
          initialMessages={initialMessages ?? []}
          limits={{ questionMaxChars: ADVISOR.questionMaxChars, historyTurns: ADVISOR.historyTurns, historyTurnMaxChars: ADVISOR.historyTurnMaxChars }}
        />
      </CurrencyProvider>
    </div>
  );
}
