"use server";
// Server Function of Interview practice. The student ID comes from the session (spec 6.3), the question text from
// our bank by ID (never from the browser), and the answer is checked by code before any AI call. Nothing is stored:
// only the daily count in ai_usage changes. The answer has the shape { success, data, error } (spec 7.4).
import { z } from "zod";
import { essayRunner } from "@/ai/essay-runner";
import { interviewModel, runInterviewCheck, type InterviewFeedback } from "@/ai/interview-check";
import { INTERVIEW } from "@/config/settings";
import { interviewText, type InterviewError } from "@/content/interview";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { answerStats, findQuestion } from "@/logic/interview";
import { claimInterviewCheck, releaseInterviewCheck } from "@/services/interview-usage";
import { getStudent } from "@/services/student";

export type InterviewAnswer =
  | { success: true; data: InterviewFeedback; error: null }
  | { success: false; data: null; error: string; code: InterviewError };

const fail = (code: InterviewError): InterviewAnswer => ({ success: false, data: null, error: interviewText.errors[code], code });

// Characters, not words: a cheap bound before counting. 300 words of long words stay well under it.
const InputSchema = z.strictObject({
  questionId: z.string().min(1).max(20),
  answer: z.string().max(INTERVIEW.answerMaxWords * 20),
});

export async function checkInterviewAnswer(input: unknown): Promise<InterviewAnswer> {
  const parsed = InputSchema.safeParse(input);
  if (!parsed.success) return fail("bad_input");
  const question = findQuestion(parsed.data.questionId);
  if (!question) return fail("bad_input");

  const student = await getStudent();
  if (!student) return fail("no_student");
  if (!checkRateLimit("interview-check", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) return fail("too_fast");

  const answer = parsed.data.answer.trim();
  const stats = answerStats(answer);
  if (stats.tooShort) return fail("too_short");
  if (stats.tooLong) return fail("too_long");

  const runner = essayRunner();
  if (!runner) return fail("not_configured");

  const claim = await claimInterviewCheck(student.profileId);
  if (!claim.allowed) return fail(claim.reason);

  try {
    const outcome = await runInterviewCheck({ question: question.text, answer }, runner, { model: interviewModel() });
    if (outcome.status === "ready") return { success: true, data: outcome.feedback, error: null };
    // A refusal or an outage is not a real check, so it does not use up the student's day.
    if (outcome.status !== "format") await releaseInterviewCheck(student.profileId);
    return fail(outcome.status === "refused" ? "write_for_me" : outcome.status);
  } catch (error) {
    await releaseInterviewCheck(student.profileId);
    console.error("[interview] check failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return fail("unavailable");
  }
}
