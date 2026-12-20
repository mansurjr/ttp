// Check my essay (spec 2.6 Part 1, 6.9) and "This comment is wrong" (spec 2.6, 6.10). Server only.
// The student comes from the session. Nothing here stores the draft: a check of an unsaved draft stays in server
// memory, and Save version stores it with the version (spec 7.3, 7.5).
import "server-only";
import { z } from "zod";
import { essayModels } from "@/ai/essay-config";
import { runEssayAi } from "@/ai/essay-check";
import { asksToWriteForMe } from "@/ai/essay-guards";
import type { JsonJobRunner } from "@/ai/essay-job";
import { findResultItem, type EssayAiResult } from "@/ai/essay-schemas";
import { AI_LIMITS } from "@/config/settings";
import { createClient } from "@/lib/supabase/server";
import { instantChecks, readyForAiCheck, type InstantCheck } from "@/logic/essay-checks";
import { RUBRIC_VERSION } from "@/logic/essay-rubric";
import { addAiTokens } from "./advisor-tools";
import { practiceReview } from "./essay-examples";
import { loadEssayTarget, loadNameIndex, loadOtherEssays, loadProfileSummary } from "./essays-context";
import { EssayDraftInput, currentModelVersion, essayInputKey, findStoredCheck, recallCheck, rememberCheck, resolveDraft, type StudioResult } from "./essays-draft";
import { claimEssayCheck, releaseEssayCheck } from "./essays-usage";
import { getStudent } from "./student";

/** The AI part of a check, as the check panel shows it. */
export type EssayAiState =
  | { status: "ready"; origin: "new" | "stored" | "practice"; result: EssayAiResult }
  /** "Write it for me": one friendly sentence and questions instead (studioText.refusal, spec 2.6). */
  | { status: "refused" }
  | { status: "not_requested" | "empty" | "too_long" | "busy" | "format" }
  | { status: "limit"; perDay: number };

export interface EssayCheckView {
  /** The stored-result key. The "This comment is wrong" button sends it back. null = no AI check ran. */
  inputKey: string | null;
  instant: InstantCheck[];
  ai: EssayAiState;
}

export const CheckInput = EssayDraftInput.extend({
  /** false = only the instant checks, for the live counter while the student types. */
  ai: z.boolean().default(true),
});

/**
 * Runs the instant checks, then the AI check if asked: the stored result when this exact draft was checked before
 * (spec 2.6 "Same draft, same result"), else one new check counted against the daily limit (spec 6.6).
 * `runner` is the JSON job of src/ai/service.ts; without it the AI part answers "busy".
 */
export async function checkEssayDraft(body: unknown, deps: { runner: JsonJobRunner | null; signal?: AbortSignal }): Promise<StudioResult<EssayCheckView>> {
  const parsed = CheckInput.safeParse(body);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const student = await getStudent();
  if (!student) return { ok: false, error: "no_student" };
  const input = parsed.data;
  const db = await createClient();
  const target = await loadEssayTarget(db, input, [student.input.majorGroup, student.input.secondMajorGroup]);
  const draft = target ? resolveDraft(input, target) : null;
  if (!target || !draft) return { ok: false, error: "invalid" };

  const texts = draft.answers.map((a) => a.text);
  let instant: InstantCheck[];
  try {
    const [names, otherEssays] = await Promise.all([loadNameIndex(), loadOtherEssays(db, student.profileId, input.essayId ?? null)]);
    instant = instantChecks({ kind: input.kind, answers: texts, limit: draft.limit, forUniversity: target.university, names, otherEssays });
  } catch (error) {
    console.error("[studio] could not run the instant checks:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { ok: false, error: "failed" };
  }
  const view = (ai: EssayAiState, inputKey: string | null = null): StudioResult<EssayCheckView> => ({ ok: true, data: { inputKey, instant, ai } });

  if (!input.ai) return view({ status: "not_requested" });
  if (!texts.some((t) => t.trim())) return view({ status: "empty" });
  if (!readyForAiCheck(texts)) return view({ status: "too_long" });
  // No AI call and no daily check for a "please write it" request (spec 2.6).
  if (asksToWriteForMe(texts)) return view({ status: "refused" });
  const modelVersion = currentModelVersion();
  const sample = practiceReview(input.kind, texts);
  if (sample) {
    // Use the current student's instant checks and normal Save version key, even for a practice draft.
    const key = modelVersion ? essayInputKey(draft, modelVersion) : null;
    if (key) rememberCheck(student.profileId, key, { result: sample, instant });
    return view({ status: "ready", origin: "practice", result: sample }, key);
  }
  if (!modelVersion || !deps.runner) return view({ status: "busy" });

  const key = essayInputKey(draft, modelVersion);
  const stored = await findStoredCheck(db, student.profileId, key);
  if (stored) return view({ status: "ready", origin: "stored", result: stored.result }, key);
  const remembered = recallCheck(student.profileId, key);
  if (remembered) return view({ status: "ready", origin: "stored", result: remembered.result }, key);

  const claim = await claimEssayCheck(student.profileId);
  if (!claim.allowed) return view(claim.reason === "limit" ? { status: "limit", perDay: AI_LIMITS.essayChecksPerDay } : { status: "busy" });

  const profile = await loadProfileSummary(db, student.profileId);
  const u = target.university;
  const outcome = await runEssayAi(
    {
      kind: input.kind,
      focus: input.focus,
      answers: draft.answers,
      limit: draft.limit ? { value: draft.limit.value, unit: draft.limit.unit } : null,
      university: u ? { name: u.name, country: u.country, programs: u.programs, requiredTopics: target.part?.requiredTopics ?? [] } : null,
      profile,
    },
    deps.runner,
    { models: essayModels(), signal: deps.signal },
  );
  void addAiTokens(student.profileId, outcome.tokens);
  if (outcome.status !== "ready") {
    if (outcome.status === "refused") return view({ status: "refused" });
    // Scorer and Coach run in parallel. A failed review can still have billable tokens (spec 6.6).
    if (!deps.signal?.aborted) await releaseEssayCheck(student.profileId);
    return view({ status: outcome.status === "format" ? "format" : "busy" });
  }
  rememberCheck(student.profileId, key, { result: outcome.result, instant });
  return view({ status: "ready", origin: "new", result: outcome.result }, key);
}

// ---- "This comment is wrong" ----

export const ReportInput = z.object({
  inputKey: z.string().regex(/^[0-9a-f]{64}$/),
  /** An ID of the checked result, for example "c3" or "a0-p-specific_details" (essay-guards.ts). */
  itemId: z.string().regex(/^[a-z0-9_-]{1,40}$/),
});

/**
 * Stores one report. The AI's words come from the stored or remembered check, never from the request.
 * A report on a draft that was never saved keeps no words of the draft (migration 0013).
 */
export async function reportWrongComment(body: unknown): Promise<StudioResult<{ reported: true }>> {
  const parsed = ReportInput.safeParse(body);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const student = await getStudent();
  if (!student) return { ok: false, error: "no_student" };
  const { inputKey, itemId } = parsed.data;
  const db = await createClient();

  const stored = await findStoredCheck(db, student.profileId, inputKey);
  const result = stored?.result ?? recallCheck(student.profileId, inputKey)?.result ?? null;
  const item = result ? findResultItem(result, itemId) : null;
  if (!result || !item) return { ok: false, error: "not_found" };

  const { error } = await db.from("check_reports").insert({
    profile_id: student.profileId,
    check_id: stored?.id ?? null,
    input_key: inputKey,
    rubric_version: result.rubricVersion || RUBRIC_VERSION,
    model_version: currentModelVersion(),
    section: item.section,
    item_id: itemId,
    item_text: item.text.slice(0, 600),
  });
  // Reported twice: the first report stands.
  if (error && error.code !== "23505") {
    console.error("[studio] could not store the report:", error.code ?? "unknown");
    return { ok: false, error: "failed" };
  }
  return { ok: true, data: { reported: true } };
}
