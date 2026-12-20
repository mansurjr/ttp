// "Check my story with AI" on the Application Check (spec 2.6 Part 4, 6.9, 7.4). Server only.
// Code first (the checklist), then one AI call with a fixed format through the AI service, then the server checks
// (src/ai/essay-story.ts). The same essays and lists give the stored result without a new call (spec 6.9 "Stored
// result"); a new call counts against AI_LIMITS.applicationChecksPerDay. The student comes from the session.
import "server-only";
import { z } from "zod";
import { essayModels } from "@/ai/essay-config";
import type { JsonJobRunner } from "@/ai/essay-job";
import { runStoryAi } from "@/ai/essay-story";
import { AI_LIMITS } from "@/config/settings";
import { createClient } from "@/lib/supabase/server";
import { addAiTokens } from "./advisor-tools";
import { SlugInput, findStoredStory, loadCheckData, storyInputKey, storyModelVersion, storyView, type StoryState } from "./application-check";
import { claimApplicationCheck, releaseApplicationCheck, storeApplicationCheck } from "./application-check-usage";
import type { StudioResult } from "./essays-draft";
import { getStudent } from "./student";

export const StoryCheckInput = z.object({ slug: SlugInput });

/** `runner` is the JSON job of src/ai/service.ts; without it the AI part answers "unavailable". */
export async function runStoryCheck(body: unknown, deps: { runner: JsonJobRunner | null; signal?: AbortSignal }): Promise<StudioResult<StoryState>> {
  const parsed = StoryCheckInput.safeParse(body);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const student = await getStudent();
  if (!student) return { ok: false, error: "no_student" };
  try {
    const db = await createClient();
    const data = await loadCheckData(db, student, parsed.data.slug);
    if (!data) return { ok: false, error: "not_found" };
    const done = (story: StoryState): StudioResult<StoryState> => ({ ok: true, data: story });
    if (!data.story.essays.length) return done({ status: "no_essays" });
    const modelVersion = storyModelVersion();
    if (!modelVersion) return done({ status: "unavailable" });

    const inputKey = storyInputKey(data, modelVersion);
    const stored = await findStoredStory(db, student.profileId, data.university.id, inputKey);
    if (stored) return done(storyView(stored, data, "stored"));
    if (!deps.runner) return done({ status: "unavailable" });

    const claim = await claimApplicationCheck({ profileId: student.profileId, universityId: data.university.id, inputKey, modelVersion });
    if (!claim.allowed) return done(claim.reason === "limit" ? { status: "limit", perDay: AI_LIMITS.applicationChecksPerDay } : { status: "busy" });

    const outcome = await runStoryAi(data.story, deps.runner, { model: essayModels().coach, signal: deps.signal });
    void addAiTokens(student.profileId, outcome.tokens);
    if (outcome.status !== "ready") {
      // No answer came back at all: the check does not count (spec 6.6).
      if (outcome.tokens === 0 && !deps.signal?.aborted) await releaseApplicationCheck(claim.id);
      return done(outcome.status === "not_configured" ? { status: "unavailable" } : { status: "busy" });
    }
    await storeApplicationCheck({ id: claim.id, profileId: student.profileId, universityId: data.university.id, result: outcome.result });
    return done(storyView(outcome.result, data, "new"));
  } catch (error) {
    console.error("[studio] the application story check failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { ok: false, error: "failed" };
  }
}
