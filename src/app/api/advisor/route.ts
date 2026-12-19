// POST /api/advisor: one advisor question (spec F9, 6.2). The only route that streams (spec 7.4), as NDJSON:
// {type:"step"} lines while the tools run, then one {type:"answer"} or {type:"error"} line.
// The student comes from the session; the body holds only the question and recent chat turns (spec 6.3).
// The chat turns come from the browser, so the service sends them to the model as data, never as its own turns.
import { z } from "zod";
import { aiConfigured, runAdvisor } from "@/ai/service";
import { isClearlyOffTopic } from "@/ai/topic";
import type { AdvisorEvent } from "@/components/advisor/types";
import { ADVISOR } from "@/ai/config";
import { AI_LIMITS } from "@/config/settings";
import { advisorText } from "@/content/advisor";
import { loadRecentChatTurns, ownsConversation, saveExchange } from "@/services/advisor-history";
import { addAiTokens, answerView, claimAiUse, loadAdvisorContext, releaseAiUse, savedExampleView } from "@/services/advisor-tools";
import { track } from "@/services/tracking";

const Body = z.object({
  question: z.string().trim().min(1).max(ADVISOR.questionMaxChars),
  conversationId: z.uuid().optional(),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(ADVISOR.historyTurnMaxChars) }))
    .max(ADVISOR.historyTurns)
    .default([]),
});

const NDJSON = { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" };
const line = (event: AdvisorEvent) => `${JSON.stringify(event)}\n`;

/** A one-line answer for errors found before any AI work starts. */
function single(event: AdvisorEvent, status: number): Response {
  return new Response(line(event), { status, headers: NDJSON });
}

export async function POST(request: Request): Promise<Response> {
  const e = advisorText.errors;
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return single({ type: "error", message: e.invalid(ADVISOR.questionMaxChars), example: null }, 400);

  let loaded: Awaited<ReturnType<typeof loadAdvisorContext>>;
  try {
    loaded = await loadAdvisorContext();
  } catch (error) {
    console.error("[advisor] could not load the student data:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return single({ type: "error", message: e.busy, example: null }, 503);
  }
  if (!loaded) return single({ type: "error", message: e.noStudent, example: null }, 401);
  const { student, ctx } = loaded;
  const activeConversationId = parsed.data.conversationId ?? null;
  if (activeConversationId && !(await ownsConversation(student.profileId, activeConversationId))) {
    return single({ type: "error", message: e.busy, example: null }, 404);
  }

  // Refuse clearly off-topic prompts immediately: no tokens spent and no daily question used.
  if (isClearlyOffTopic(parsed.data.question)) {
    return single(
      {
        type: "answer",
        answer: {
          message: advisorText.answer.offTopic,
          warnings: [],
          followUps: [...advisorText.answer.offTopicFollowUps],
          tasks: [],
          cards: [],
          savedExample: false,
        },
      },
      200,
    );
  }

  // Spec 6.7: only the demo student gets the hand-written example, and it is always labelled.
  const example = student.isDemo ? savedExampleView(ctx) : null;

  // Spec 8.4 test 14: without an AI key the rest of the app works and the advisor says it is busy.
  if (!aiConfigured()) return single({ type: "error", message: e.busy, example }, 503);

  const claim = await claimAiUse(student.profileId);
  if (!claim.allowed) {
    return claim.reason === "limit"
      ? single({ type: "error", message: e.limit(AI_LIMITS.questionsPerDay), example: null }, 429)
      : single({ type: "error", message: e.busy, example }, 503);
  }
  void track("advisor_question");
  // Recall saved turns from the database when continuing a persisted conversation (falls back to client turns for turn 1).
  const recalledHistory = activeConversationId
    ? await loadRecentChatTurns(student.profileId, activeConversationId, ADVISOR.historyTurns, ADVISOR.historyTurnMaxChars)
    : parsed.data.history;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const recordedSteps: string[] = [];
      const send = (event: AdvisorEvent) => {
        if (event.type === "step") recordedSteps.push(event.text);
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(line(event)));
        } catch {
          open = false; // the student left the page
        }
      };
      try {
        send({ type: "step", text: advisorText.steps.start });
        const result = await runAdvisor({
          question: parsed.data.question,
          history: recalledHistory,
          ctx,
          onStep: (text) => send({ type: "step", text }),
          signal: request.signal,
        });
        void addAiTokens(student.profileId, result.tokens);
        // No answer came back at all (the provider is down or timed out first): the question does not count, so an
        // outage cannot use up the student's day (spec 6.6). A student who left the page keeps the count.
        if (!result.ok && result.tokens === 0 && !request.signal.aborted) void releaseAiUse(student.profileId);

        const answer = result.ok ? answerView(ctx, result.answer, result.messageRemoved) : null;
        // Spec 6.5: a message that failed the checks twice is dropped and only the cards are shown.
        // With no cards either, there is nothing safe to show, so the student gets the busy message.
        if (answer && (answer.message || answer.cards.length)) {
          send({ type: "step", text: advisorText.steps.checking });
          const saved = await saveExchange({
            profileId: student.profileId,
            conversationId: activeConversationId,
            question: parsed.data.question,
            answer,
            steps: recordedSteps,
          });
          send({
            type: "answer",
            answer,
            conversationId: saved?.conversationId ?? activeConversationId ?? undefined,
            title: saved?.title,
          });
        } else {
          send({ type: "error", message: e.busy, example });
        }
      } catch (error) {
        console.error("[advisor] the answer could not be built:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
        send({ type: "error", message: e.busy, example });
      } finally {
        try {
          if (open) controller.close();
        } catch {
          // already closed because the student left the page
        }
      }
    },
  });

  return new Response(stream, { headers: NDJSON });
}
