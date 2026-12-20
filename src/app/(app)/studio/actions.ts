"use server";
// Server Functions of the Essay Studio (spec 2.6 Part 1, 7.4). The services check every input with Zod and take the
// student from the session (spec 6.3); here each call also keeps to a burst limit, and every answer has the shape
// { success, data, error } with a plain sentence as the error (spec 7.4, 7.5). The daily AI limit is in the service
// (AI_LIMITS.essayChecksPerDay).
import { revalidatePath } from "next/cache";
import { essayRunner } from "@/ai/essay-runner";
import { studioText, studioUi } from "@/content/studio";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { checkEssayDraft, reportWrongComment, type EssayCheckView } from "@/services/essays-check";
import type { StudioResult } from "@/services/essays-draft";
import { deleteEssay, loadEssayVersion, saveEssayVersion, setEssayFinal, type EssayDetail, type EssayVersionView, type SavedVersion } from "@/services/essays-versions";
import { getStudent } from "@/services/student";

export type StudioAnswer<T> = { success: true; data: T; error: null } | { success: false; data: null; error: string };

const fail = (error: string): StudioAnswer<never> => ({ success: false, data: null, error });

function answer<T>(result: StudioResult<T>): StudioAnswer<T> {
  return result.ok ? { success: true, data: result.data, error: null } : fail(studioText.errors[result.error]);
}

/**
 * The burst limit of one student. Live instant checks (while typing), AI checks and other changes each have their
 * own bucket, so fast typing never blocks Save version.
 */
async function limited(bucket: "instant" | "check" | "change"): Promise<StudioAnswer<never> | null> {
  const student = await getStudent();
  if (!student) return fail(studioText.errors.no_student);
  const ok = checkRateLimit(`studio-${bucket}`, [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed;
  return ok ? null : fail(studioUi.editor.tooFast);
}

/** Check my essay (ai: true) and the live instant checks (ai: false). Nothing is stored (spec 7.5). */
export async function checkEssay(body: unknown): Promise<StudioAnswer<EssayCheckView>> {
  const instantOnly = typeof body === "object" && body !== null && (body as { ai?: unknown }).ai === false;
  const blocked = await limited(instantOnly ? "instant" : "check");
  if (blocked) return blocked;
  return answer(await checkEssayDraft(body, { runner: instantOnly ? null : essayRunner() }));
}

/** Save version: the only way a draft is stored (spec 2.6, 7.5). */
export async function saveVersion(body: unknown): Promise<StudioAnswer<SavedVersion>> {
  const blocked = await limited("change");
  if (blocked) return blocked;
  const result = await saveEssayVersion(body);
  if (result.ok) revalidatePath("/studio");
  return answer(result);
}

export async function openVersion(input: unknown): Promise<StudioAnswer<EssayVersionView>> {
  const blocked = await limited("change");
  if (blocked) return blocked;
  return answer(await loadEssayVersion(input));
}

/** "This comment is wrong" (spec 2.6, 6.10). */
export async function reportComment(body: unknown): Promise<StudioAnswer<{ reported: true }>> {
  const blocked = await limited("change");
  if (blocked) return blocked;
  return answer(await reportWrongComment(body));
}

/** Only the student sets Final (spec 2.6). */
export async function markFinal(input: unknown): Promise<StudioAnswer<{ status: EssayDetail["status"] }>> {
  const blocked = await limited("change");
  if (blocked) return blocked;
  const result = await setEssayFinal(input);
  if (result.ok) revalidatePath("/studio");
  return answer(result);
}

export async function removeEssay(essayId: unknown): Promise<StudioAnswer<{ deleted: true }>> {
  const blocked = await limited("change");
  if (blocked) return blocked;
  const result = await deleteEssay(essayId);
  if (result.ok) revalidatePath("/studio");
  return answer(result);
}
