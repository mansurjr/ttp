"use server";
// "Check my story with AI" on the Application Check (spec 2.6 Part 4; 7.4 POST /api/studio/application-check).
// The service checks the input with Zod and takes the student from the session (spec 6.3); here the call also keeps
// to a burst limit, and the answer has the shape { success, data, error } with a plain sentence as the error
// (spec 7.4, 7.5). The daily AI limit is in the service (AI_LIMITS.applicationChecksPerDay).
import { essayRunner } from "@/ai/essay-runner";
import { applicationCheckErrors } from "@/content/application-check";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import type { StoryState } from "@/services/application-check";
import { runStoryCheck } from "@/services/application-check-story";
import { getStudent } from "@/services/student";

export type StoryAnswer = { success: true; data: StoryState; error: null } | { success: false; data: null; error: string };

const fail = (error: string): StoryAnswer => ({ success: false, data: null, error });

export async function checkApplicationStory(universitySlug: unknown): Promise<StoryAnswer> {
  try {
    const student = await getStudent();
    if (!student) return fail(applicationCheckErrors.no_student);
    if (!checkRateLimit("studio-application-check", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
      return fail(applicationCheckErrors.too_fast);
    }
    const result = await runStoryCheck({ slug: universitySlug }, { runner: essayRunner() });
    return result.ok ? { success: true, data: result.data, error: null } : fail(applicationCheckErrors[result.error]);
  } catch (error) {
    console.error("[studio] application check action failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return fail(applicationCheckErrors.failed);
  }
}
