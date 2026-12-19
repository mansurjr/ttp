// Saved essays and their versions (spec 2.6 "Saving and versions", 7.4). Server only.
// Nothing is stored until the student presses Save version (spec 7.5). Each saved version keeps its text and,
// when this exact draft was checked, its check (spec 7.3). The versions show the change in levels.
// The student comes from the session; essays and versions go through RLS, the check is written by the server
// (checks are server-only, migration 0013) for the version just saved by this student.
import "server-only";
import { z } from "zod";
import { EssayAiResultSchema, type EssayAiResult } from "@/ai/essay-schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { countCharacters, countWords } from "@/logic/essay-text";
import { DraftSchema, textToDoc, type Draft } from "@/logic/essay-doc";
import type { InstantCheck } from "@/logic/essay-checks";
import type { EssayFocus, EssayKind, LimitUnit } from "@/logic/essay-kinds";
import { levelChanges, type Level, type LevelChange, type RubricPointId } from "@/logic/essay-rubric";
import { loadEssayTarget } from "./essays-context";
import { EssayDraftInput, currentModelVersion, essayInputKey, findStoredCheck, recallCheck, resolveDraft, type StudioResult } from "./essays-draft";
import { getStudent } from "./student";

type Db = Awaited<ReturnType<typeof createClient>>;
const UNIQUE_VIOLATION = "23505";

const fail = (error: "no_student" | "invalid" | "not_found" | "failed", log?: string): { ok: false; error: typeof error } => {
  if (log) console.error(`[studio] ${log}`);
  return { ok: false, error };
};

// ---- Save version ----

export interface SavedVersion {
  essayId: string;
  number: number;
  /** true = the check of this exact draft was stored with the version. */
  checked: boolean;
}

/** Finds the essay for this draft, or creates it on the first Save version (spec 7.3). */
async function essayFor(db: Db, profileId: string, d: NonNullable<ReturnType<typeof resolveDraft>>): Promise<string | "not_found" | "invalid" | null> {
  const { input, target } = d;
  const fields = {
    type: input.kind,
    focus: input.focus,
    title: input.title || null,
    question_text: d.answers[0]?.question || null,
    // The student's own limit is kept only when none is published (spec 5.6).
    limit_value: d.limit?.origin === "student" ? d.limit.value : null,
    limit_unit: d.limit?.origin === "student" ? d.limit.unit : null,
    updated_at: new Date().toISOString(),
  };
  let essayId = input.essayId ?? null;
  if (essayId) {
    const { data } = await db.from("essays").select("id, part_id, university_id").eq("id", essayId).maybeSingle<{ id: string; part_id: string | null; university_id: string | null }>();
    if (!data) return "not_found";
    // An essay keeps its part and university: a draft for another one is another essay.
    if (data.part_id !== (target.part?.id ?? null) || data.university_id !== (target.university?.id ?? null)) return "invalid";
  } else if (target.part) {
    const { data } = await db.from("essays").select("id").eq("profile_id", profileId).eq("part_id", target.part.id).eq("slot", input.slot).maybeSingle<{ id: string }>();
    essayId = data?.id ?? null;
  }
  if (essayId) {
    const { error } = await db.from("essays").update(fields).eq("id", essayId);
    return error ? null : essayId;
  }
  const created = await db
    .from("essays")
    .insert({ profile_id: profileId, university_id: target.university?.id ?? null, part_id: target.part?.id ?? null, slot: target.part ? input.slot : 1, status: "draft", ...fields })
    .select("id")
    .single<{ id: string }>();
  if (created.error?.code === UNIQUE_VIOLATION && target.part) {
    // Two saves at the same moment: the other one made the essay first.
    const { data } = await db.from("essays").select("id").eq("profile_id", profileId).eq("part_id", target.part.id).eq("slot", input.slot).maybeSingle<{ id: string }>();
    return data?.id ?? null;
  }
  return created.data?.id ?? null;
}

async function insertVersion(db: Db, essayId: string, row: { draft_text: string; word_count: number; char_count: number; questions: string[]; content: Draft }) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: last } = await db.from("essay_versions").select("number").eq("essay_id", essayId).order("number", { ascending: false }).limit(1).maybeSingle<{ number: number }>();
    const number = (last?.number ?? 0) + 1;
    const { data, error } = await db.from("essay_versions").insert({ essay_id: essayId, number, ...row }).select("id, number").single<{ id: string; number: number }>();
    if (data) return data;
    if (error?.code !== UNIQUE_VIOLATION) return null;
  }
  return null;
}

/** Save version: stores the draft as the next version, with its check when this exact draft was checked. */
export async function saveEssayVersion(body: unknown): Promise<StudioResult<SavedVersion>> {
  const parsed = EssayDraftInput.safeParse(body);
  if (!parsed.success) return fail("invalid");
  const student = await getStudent();
  if (!student) return fail("no_student");
  const db = await createClient();
  const target = await loadEssayTarget(db, parsed.data);
  const d = target ? resolveDraft(parsed.data, target) : null;
  if (!d || !d.answers.some((a) => a.text.trim())) return fail("invalid");

  const essayId = await essayFor(db, student.profileId, d);
  if (essayId === "not_found" || essayId === "invalid") return fail(essayId);
  if (!essayId) return fail("failed", "could not save the essay");
  const texts = d.answers.map((a) => a.text);
  const version = await insertVersion(db, essayId, {
    draft_text: texts.join("\n\n"),
    word_count: texts.reduce((sum, t) => sum + countWords(t), 0),
    char_count: texts.reduce((sum, t) => sum + countCharacters(t), 0),
    questions: d.answers.map((a) => a.question),
    content: parsed.data.draft,
  });
  if (!version) return fail("failed", "could not save the version");

  // The check of this exact draft: from server memory (checked, not saved yet) or from an earlier version.
  const modelVersion = currentModelVersion();
  const key = modelVersion ? essayInputKey(d, modelVersion) : null;
  const check = key ? (recallCheck(student.profileId, key) ?? (await findStoredCheck(db, student.profileId, key))) : null;
  let checked = false;
  if (key && check) {
    const { error } = await createAdminClient().from("checks").insert({
      profile_id: student.profileId,
      kind: "essay",
      target_id: essayId,
      input_key: key,
      rubric_version: check.result.rubricVersion,
      model_version: modelVersion,
      code_result: "instant" in check ? check.instant : null,
      ai_result: check.result,
      essay_version_id: version.id,
    });
    checked = !error;
    if (error) console.error("[studio] could not store the check:", error.code ?? "unknown");
  }
  // A new version is not final: only the student sets Final, on the version they choose (spec 2.6).
  await db.from("essays").update({ status: checked ? "checked" : "draft" }).eq("id", essayId);
  return { ok: true, data: { essayId, number: version.number, checked } };
}

// ---- One essay and its versions ----

export interface EssayVersionSummary {
  number: number;
  savedAt: string;
  wordCount: number;
  charCount: number | null;
  /** The levels of each answer (one, or three for UCAS), or null when the version was not checked. */
  levels: Partial<Record<RubricPointId, Level>>[] | null;
  /** "Version 3: Specific details went from Getting there to Solid" (spec 2.6), against the last checked version. */
  changes: (LevelChange & { answer: number })[];
}

export interface EssayDetail {
  id: string;
  universityId: string | null;
  partId: string | null;
  slot: number;
  kind: EssayKind;
  focus: EssayFocus;
  title: string | null;
  /** The limit the student entered (used only when none is published). */
  ownLimit: { value: number; unit: LimitUnit } | null;
  status: "draft" | "checked" | "final";
  versions: EssayVersionSummary[];
}

const IdInput = z.uuid();

const levelsOf = (result: EssayAiResult) => result.scorer.map((s) => Object.fromEntries(s.points.map((p) => [p.point, p.level])) as Partial<Record<RubricPointId, Level>>);

export async function loadEssay(essayId: unknown): Promise<StudioResult<EssayDetail>> {
  const id = IdInput.safeParse(essayId);
  if (!id.success) return fail("invalid");
  const student = await getStudent();
  if (!student) return fail("no_student");
  const db = await createClient();
  const { data: e } = await db
    .from("essays")
    .select("id, university_id, part_id, slot, type, focus, title, limit_value, limit_unit, status")
    .eq("id", id.data)
    .maybeSingle<{ id: string; university_id: string | null; part_id: string | null; slot: number; type: EssayKind; focus: EssayFocus; title: string | null; limit_value: number | null; limit_unit: LimitUnit | null; status: EssayDetail["status"] }>();
  if (!e) return fail("not_found");
  const { data: versions } = await db
    .from("essay_versions")
    .select("id, number, saved_at, word_count, char_count")
    .eq("essay_id", e.id)
    .order("number")
    .returns<{ id: string; number: number; saved_at: string; word_count: number; char_count: number | null }[]>();
  const ids = (versions ?? []).map((v) => v.id);
  const { data: checks } = ids.length
    ? await db.from("checks").select("essay_version_id, ai_result").in("essay_version_id", ids).returns<{ essay_version_id: string; ai_result: unknown }[]>()
    : { data: [] };
  const levelsByVersion = new Map<string, Partial<Record<RubricPointId, Level>>[]>();
  for (const c of checks ?? []) {
    const parsed = EssayAiResultSchema.safeParse(c.ai_result);
    if (parsed.success) levelsByVersion.set(c.essay_version_id, levelsOf(parsed.data));
  }
  let previous: Partial<Record<RubricPointId, Level>>[] | null = null;
  const summaries = (versions ?? []).map((v): EssayVersionSummary => {
    const levels = levelsByVersion.get(v.id) ?? null;
    const changes = levels && previous ? levels.flatMap((answer, i) => levelChanges(previous?.[i] ?? {}, answer).map((c) => ({ ...c, answer: i }))) : [];
    if (levels) previous = levels;
    return { number: v.number, savedAt: v.saved_at, wordCount: v.word_count, charCount: v.char_count, levels, changes };
  });
  return {
    ok: true,
    data: {
      id: e.id, universityId: e.university_id, partId: e.part_id, slot: e.slot, kind: e.type, focus: e.focus, title: e.title,
      ownLimit: e.limit_value != null && e.limit_unit ? { value: e.limit_value, unit: e.limit_unit } : null,
      status: e.status,
      versions: summaries,
    },
  };
}

export interface EssayVersionView {
  number: number;
  savedAt: string;
  draft: Draft;
  /** The check kept with this version, or null. inputKey goes back with "This comment is wrong". */
  check: { inputKey: string; instant: InstantCheck[] | null; result: EssayAiResult } | null;
}

/** One saved version with its text and check. Without a number, the latest version. */
export async function loadEssayVersion(input: unknown): Promise<StudioResult<EssayVersionView>> {
  const parsed = z.object({ essayId: z.uuid(), number: z.number().int().min(1).optional() }).safeParse(input);
  if (!parsed.success) return fail("invalid");
  const student = await getStudent();
  if (!student) return fail("no_student");
  const db = await createClient();
  type VersionRow = { id: string; number: number; saved_at: string; draft_text: string; questions: string[]; content: unknown };
  const columns = "id, number, saved_at, draft_text, questions, content";
  const versions = db.from("essay_versions").select(columns).eq("essay_id", parsed.data.essayId);
  const { data: v } = parsed.data.number
    ? await versions.eq("number", parsed.data.number).maybeSingle<VersionRow>()
    : await versions.order("number", { ascending: false }).limit(1).maybeSingle<VersionRow>();
  if (!v) return fail("not_found");
  const stored = DraftSchema.safeParse(v.content);
  // A version saved without rich text is shown as plain paragraphs.
  const draft = stored.success ? stored.data : { answers: [{ question: v.questions[0] ?? "", doc: textToDoc(v.draft_text) }] };
  const { data: c } = await db.from("checks").select("input_key, code_result, ai_result").eq("essay_version_id", v.id).maybeSingle<{ input_key: string; code_result: unknown; ai_result: unknown }>();
  const result = c ? EssayAiResultSchema.safeParse(c.ai_result) : null;
  return {
    ok: true,
    data: {
      number: v.number,
      savedAt: v.saved_at,
      draft,
      check: c && result?.success ? { inputKey: c.input_key, instant: Array.isArray(c.code_result) ? (c.code_result as InstantCheck[]) : null, result: result.data } : null,
    },
  };
}

// ---- Final, and delete ----

/** Only the student sets Final (spec 2.6), and only on an essay with a saved version. */
export async function setEssayFinal(input: unknown): Promise<StudioResult<{ status: EssayDetail["status"] }>> {
  const parsed = z.object({ essayId: z.uuid(), final: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("invalid");
  const student = await getStudent();
  if (!student) return fail("no_student");
  const db = await createClient();
  const { data: latest } = await db.from("essay_versions").select("id").eq("essay_id", parsed.data.essayId).order("number", { ascending: false }).limit(1).maybeSingle<{ id: string }>();
  if (!latest) return fail("not_found");
  let status: EssayDetail["status"] = "final";
  if (!parsed.data.final) {
    const { data: check } = await db.from("checks").select("id").eq("essay_version_id", latest.id).maybeSingle<{ id: string }>();
    status = check ? "checked" : "draft";
  }
  const { data, error } = await db.from("essays").update({ status, updated_at: new Date().toISOString() }).eq("id", parsed.data.essayId).select("id");
  if (error) return fail("failed", `could not set the status: ${error.code ?? "unknown"}`);
  return data?.length ? { ok: true, data: { status } } : fail("not_found");
}

/** Deletes an essay with all its versions, checks and reports (spec 7.4, 7.5). */
export async function deleteEssay(essayId: unknown): Promise<StudioResult<{ deleted: true }>> {
  const id = IdInput.safeParse(essayId);
  if (!id.success) return fail("invalid");
  const student = await getStudent();
  if (!student) return fail("no_student");
  const db = await createClient();
  const { data, error } = await db.from("essays").delete().eq("id", id.data).select("id");
  if (error) return fail("failed", `could not delete the essay: ${error.code ?? "unknown"}`);
  return data?.length ? { ok: true, data: { deleted: true } } : fail("not_found");
}
