// POST /api/advisor: one advisor question (spec F9, 6.2), streamed as NDJSON ({type:"step"} then {type:"answer"|"error"}).
// The student comes from the session; rate-limiting and off-topic filtering run before heavy DB/AI work.
import { z } from "zod";
import { ADVISOR } from "@/ai/config";
import { aiConfigured, runAdvisor } from "@/ai/service";
import { coverageAnswer, uncoveredCountries } from "@/ai/coverage";
import { isClearlyOffTopic } from "@/ai/topic";
import type { AdvisorEvent } from "@/components/advisor/types";
import { AI_LIMITS } from "@/config/settings";
import { advisorText } from "@/content/advisor";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { loadRecentChatTurns, ownsConversation, saveExchange } from "@/services/advisor-history";
import { addAiTokens, answerView, claimAiUse, loadAdvisorContext, releaseAiUse, savedExampleView } from "@/services/advisor-tools";
import { getStudent } from "@/services/student";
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

function single(event: AdvisorEvent, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(line(event), { status, headers: extraHeaders ? { ...NDJSON, ...extraHeaders } : NDJSON });
}

export async function POST(request: Request): Promise<Response> {
  const e = advisorText.errors;

  // Per-IP burst limit before parsing or touching the database.
  const ip = await requestVisitorIp(request);
  const ipGate = checkRateLimit("advisor-ip", [{ key: `ip|${ip}`, limit: RATE_LIMITS.advisorIp }]);
  if (!ipGate.allowed) {
    return single({ type: "error", message: e.busy, example: null }, 429, { "Retry-After": String(ipGate.retryAfterSeconds) });
  }

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return single({ type: "error", message: e.invalid(ADVISOR.questionMaxChars), example: null }, 400);

  // Verify session and apply per-student burst limit before loading university catalog or calling AI.
  const student = await getStudent();
  if (!student) return single({ type: "error", message: e.noStudent, example: null }, 401);
  const userGate = checkRateLimit("advisor-user", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.advisorUser }]);
  if (!userGate.allowed) {
    return single({ type: "error", message: e.busy, example: null }, 429, { "Retry-After": String(userGate.retryAfterSeconds) });
  }

  const activeConversationId = parsed.data.conversationId ?? null;
  if (activeConversationId && !(await ownsConversation(student.profileId, activeConversationId))) {
    return single({ type: "error", message: e.busy, example: null }, 404);
  }

  // Refuse clearly off-topic prompts immediately: zero catalog load, zero tokens, zero daily quota spent.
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

  let loaded: Awaited<ReturnType<typeof loadAdvisorContext>>;
  try {
    loaded = await loadAdvisorContext(student);
  } catch (error) {
    console.error("[advisor] could not load the student data:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return single({ type: "error", message: e.busy, example: null }, 503);
  }
  if (!loaded) return single({ type: "error", message: e.noStudent, example: null }, 401);
  const { ctx } = loaded;

  // A country with no checked universities gets one plain answer from code: no cards, tasks or simulations for other
  // universities, and no tokens or daily question spent (user report, 20 Dec 2026).
  const covered = new Set(ctx.items.map((item) => item.record.university.country_code));
  const uncovered = uncoveredCountries(parsed.data.question, covered);
  if (uncovered) {
    const t = advisorText.answer;
    return single(
      {
        type: "answer",
        answer: {
          message: coverageAnswer(uncovered, covered, t),
          warnings: [],
          followUps: [...t.notCoveredFollowUps],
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
  if (!aiConfigured()) return single({ type: "error", message: e.busy, example }, 503);

  const claim = await claimAiUse(student.profileId);
  if (!claim.allowed) {
    return claim.reason === "limit"
      ? single({ type: "error", message: e.limit(AI_LIMITS.questionsPerDay), example: null }, 429)
      : single({ type: "error", message: e.busy, example }, 503);
  }
  void track("advisor_question");

  // Recall saved turns from DB when continuing a saved thread (falls back to client turns for turn 1).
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
          open = false;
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
        if (!result.ok && result.tokens === 0 && !request.signal.aborted) void releaseAiUse(student.profileId);

        const answer = result.ok ? answerView(ctx, result.answer, result.messageRemoved) : null;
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
            messageId: saved?.assistantMessageId,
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
          // Stream already closed by client.
        }
      }
    },
  });

  return new Response(stream, { headers: NDJSON });
}
