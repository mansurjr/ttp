// A draft sent by the editor, checked at the boundary (Zod), and the stored-result key of the essay check
// (spec 6.9: the draft, the question, the rubric version and the model version). Server only.
// A check of a draft that was never saved stays in server memory only (spec 7.3: "An essay check is kept only for a
// saved version"); Save version then stores it with the version.
import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ESSAY_AI, essayModels, essayModelVersion } from "@/ai/essay-config";
import { EssayAiResultSchema, type EssayAiResult } from "@/ai/essay-schemas";
import { readAiEnv } from "@/ai/config";
import { STUDIO } from "@/config/settings";
import type { createClient } from "@/lib/supabase/server";
import type { InstantCheck } from "@/logic/essay-checks";
import { DraftSchema, docToText, draftFitsKind } from "@/logic/essay-doc";
import { ESSAY_FOCUSES, ESSAY_KINDS, kindAllowedForPart } from "@/logic/essay-kinds";
import { RUBRIC_VERSION } from "@/logic/essay-rubric";
import { publishedLimit, resolveLimit, type ResolvedLimit } from "@/logic/studio-list";
import type { EssayTarget } from "./essays-context";

type Db = Awaited<ReturnType<typeof createClient>>;

export type StudioError = "no_student" | "invalid" | "not_found" | "failed";
/** What a Studio service returns. A route turns it into { success, data, error } (spec 7.4). */
export type StudioResult<T> = { ok: true; data: T } | { ok: false; error: StudioError };

/** What the editor sends for Check my essay and Save version. The student comes from the session, never from here. */
export const EssayDraftInput = z.object({
  /** The saved essay, or empty for an essay that is not saved yet. */
  essayId: z.uuid().nullish(),
  /** The "What you must send" row it answers, or empty for the student's own essay. */
  partId: z.uuid().nullish(),
  slot: z.number().int().min(1).max(20).default(1),
  universityId: z.uuid().nullish(),
  kind: z.enum(ESSAY_KINDS),
  focus: z.enum(ESSAY_FOCUSES).default("other"),
  title: z.string().trim().max(120).nullish(),
  /** The limit the student entered. Used only when none is published (spec 5.6). */
  limit: z.object({ value: z.number().int().min(1).max(100_000), unit: z.enum(["words", "characters"]) }).nullish(),
  draft: DraftSchema,
});
export type EssayDraftInput = z.infer<typeof EssayDraftInput>;

export interface ResolvedDraft {
  input: EssayDraftInput;
  target: EssayTarget;
  limit: ResolvedLimit | null;
  /** The pasted question and the plain text of each answer. */
  answers: { question: string; text: string }[];
}

/** null = the draft does not fit: wrong number of answers for its kind, or a kind the part does not allow. */
export function resolveDraft(input: EssayDraftInput, target: EssayTarget): ResolvedDraft | null {
  if (!draftFitsKind(input.draft, input.kind)) return null;
  if (!kindAllowedForPart(target.part?.kind ?? null, input.kind)) return null;
  const published = publishedLimit(input.kind, target.part ? { limit_value: target.part.limitValue, limit_unit: target.part.limitUnit } : null);
  const limit = resolveLimit(published, input.limit ? { limitValue: input.limit.value, limitUnit: input.limit.unit } : null);
  const answers = input.draft.answers.map((a) => ({ question: a.question, text: docToText(a.doc) }));
  return { input, target, limit, answers };
}

/** The model version of the key, or null when the AI is not set up. */
export function currentModelVersion(): string | null {
  const env = readAiEnv();
  return env ? essayModelVersion(essayModels(), env.advisorModel) : null;
}

/** sha256 of everything that changes the answer. Bold or italic do not change it: only the plain text counts. */
export function essayInputKey(d: ResolvedDraft, modelVersion: string): string {
  const key = {
    rubric: RUBRIC_VERSION,
    prompt: ESSAY_AI.promptVersion,
    model: modelVersion,
    kind: d.input.kind,
    focus: d.input.focus,
    limit: d.limit ? { value: d.limit.value, unit: d.limit.unit } : null,
    university: d.target.university?.id ?? null,
    part: d.target.part?.id ?? null,
    answers: d.answers,
  };
  return createHash("sha256").update(JSON.stringify(key)).digest("hex");
}

// ---- Checks of drafts that are not saved: server memory only ----

interface Remembered {
  result: EssayAiResult;
  instant: InstantCheck[];
  expires: number;
}
const MAX_REMEMBERED = 500;
const memory = globalThis as typeof globalThis & { __ttpEssayChecks?: Map<string, Remembered> };
const checks = () => (memory.__ttpEssayChecks ??= new Map());

export function rememberCheck(profileId: string, key: string, value: { result: EssayAiResult; instant: InstantCheck[] }): void {
  const map = checks();
  const now = Date.now();
  for (const [k, v] of map) if (v.expires <= now) map.delete(k);
  // The oldest goes first when the memory is full.
  while (map.size >= MAX_REMEMBERED) map.delete(map.keys().next().value!);
  map.set(`${profileId}:${key}`, { ...value, expires: now + STUDIO.checkCacheHours * 3_600_000 });
}

export function recallCheck(profileId: string, key: string): { result: EssayAiResult; instant: InstantCheck[] } | null {
  const hit = checks().get(`${profileId}:${key}`);
  if (!hit || hit.expires <= Date.now()) return null;
  return { result: hit.result, instant: hit.instant };
}

/** A check stored with one of the student's saved versions under this key (RLS: own rows only). */
export async function findStoredCheck(db: Db, profileId: string, key: string): Promise<{ id: string; result: EssayAiResult } | null> {
  const { data } = await db
    .from("checks")
    .select("id, ai_result")
    .eq("profile_id", profileId)
    .eq("kind", "essay")
    .eq("input_key", key)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; ai_result: unknown }>();
  const parsed = data ? EssayAiResultSchema.safeParse(data.ai_result) : null;
  return data && parsed?.success ? { id: data.id, result: parsed.data } : null;
}
