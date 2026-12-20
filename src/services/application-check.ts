// The Application Check for one university (spec 2.6 Part 4, F38, 7.4). Server only.
// Reads the public data of the university and the student's own rows (session client, RLS: own rows only), runs the
// code checks (src/logic/application-check.ts), and adds the AI "one story" lines when this exact application was
// checked before (spec 2.6: same input, same result). The AI check itself runs only when the student asks for it
// (application-check-story.ts). The student comes from the session, never from the request (spec 6.3).
import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { readAiEnv } from "@/ai/config";
import { essayModels } from "@/ai/essay-config";
import { EssayAiResultSchema } from "@/ai/essay-schemas";
import { STORY_AI, StoryAiResultSchema, type StoryAiContext, type StoryAiResult, type StoryItem } from "@/ai/essay-story";
import { majorName } from "@/ai/profile";
import { essayName, universityShortName } from "@/content/application-check";
import { createClient } from "@/lib/supabase/server";
import { applicationCheck, type ApplicationCheck, type ApplicationCheckInput, type CheckEssay, type CheckLine } from "@/logic/application-check";
import { storyLines } from "@/logic/application-check-story";
import { DraftSchema, docToText } from "@/logic/essay-doc";
import { ESSAY_FOCUSES, ESSAY_KINDS, type EssayFocus, type EssayKind, type LimitUnit } from "@/logic/essay-kinds";
import type { DeadlineRow, PartRow } from "@/logic/evaluate";
import { loadNameIndex } from "./essays-context";
import type { StudioResult } from "./essays-draft";
import { getStudent, todayIso, type Student } from "./student";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Slugs are lowercase words with dashes (supabase/migrations/0001), like the university page. */
export const SlugInput = z.string().regex(/^[a-z0-9-]{1,120}$/);

// How much of the student's lists the AI reads: enough for one application, short enough for one call.
const LIMITS = { activities: 20, honors: 10, projects: 15, name: 100, role: 80, detail: 100 } as const;

/** The AI part as the screen shows it. */
export type StoryState =
  | { status: "ready"; origin: "new" | "stored"; lines: CheckLine[] }
  /** not_run = this exact application was not checked by the AI yet: the screen offers the button. */
  | { status: "not_run" | "no_essays" | "unavailable" | "busy" }
  | { status: "limit"; perDay: number };

export interface ApplicationCheckView {
  university: { slug: string; name: string };
  /** The code lines. The AI lines are in `story`. */
  lines: CheckLine[];
  story: StoryState;
}

export interface CheckData {
  university: { id: string; slug: string; name: string };
  check: ApplicationCheck;
  story: StoryAiContext;
}

interface EssayRow {
  id: string; university_id: string | null; part_id: string | null; slot: number; type: string; focus: string; title: string | null;
  limit_value: number | null; limit_unit: string | null; status: CheckEssay["status"]; updated_at: string;
}
type ActivityRow = { id: string; name: string; role: string | null; start_date: string | null; end_date: string | null; hours_per_week: number | null; weeks_per_year: number | null; number_result: string | null; recognition: string | null };

const isKind = (v: string): v is EssayKind => (ESSAY_KINDS as readonly string[]).includes(v);
const isFocus = (v: string): v is EssayFocus => (ESSAY_FOCUSES as readonly string[]).includes(v);
const isUnit = (v: string | null): v is LimitUnit => v === "words" || v === "characters";
const cut = (v: string | null, max: number) => (v?.trim() ? v.trim().slice(0, max) : null);
const num = (v: number | string | null) => (v == null || v === "" ? null : Number(v));

/** The student's essays for this university, with the text and the saved check of each latest version. */
async function loadEssays(db: Db, profileId: string, universityId: string): Promise<{ essays: CheckEssay[]; questions: Map<string, string[]> }> {
  const { data: rows, error } = await db
    .from("essays")
    .select("id, university_id, part_id, slot, type, focus, title, limit_value, limit_unit, status, updated_at")
    .eq("profile_id", profileId)
    .eq("university_id", universityId)
    .returns<EssayRow[]>();
  if (error) throw new Error(`Database read failed: ${error.message}`);
  const essays = (rows ?? []).filter((e) => isKind(e.type));
  if (!essays.length) return { essays: [], questions: new Map() };

  const { data: versions } = await db
    .from("essay_versions")
    .select("id, essay_id, number, word_count, char_count, saved_at")
    .in("essay_id", essays.map((e) => e.id))
    .order("number", { ascending: false })
    .returns<{ id: string; essay_id: string; number: number; word_count: number; char_count: number | null; saved_at: string }[]>();
  const latest = new Map<string, NonNullable<typeof versions>[number]>();
  for (const v of versions ?? []) if (!latest.has(v.essay_id)) latest.set(v.essay_id, v);
  const ids = [...latest.values()].map((v) => v.id);
  const [texts, checks] = ids.length
    ? await Promise.all([
        db.from("essay_versions").select("id, draft_text, questions, content").in("id", ids).returns<{ id: string; draft_text: string; questions: string[] | null; content: unknown }[]>(),
        db.from("checks").select("essay_version_id, ai_result").in("essay_version_id", ids).returns<{ essay_version_id: string; ai_result: unknown }[]>(),
      ])
    : [{ data: [] }, { data: [] }];
  const textById = new Map((texts.data ?? []).map((t) => [t.id, t]));
  const topicsById = new Map<string, CheckEssay["topics"]>();
  for (const c of checks.data ?? []) {
    const parsed = EssayAiResultSchema.safeParse(c.ai_result);
    // The Coach answers the required topics. Without the Coach the topics were not checked (null).
    if (parsed.success && parsed.data.coach) topicsById.set(c.essay_version_id, parsed.data.coach.topics.map((t) => ({ topic: t.topic, status: t.status })));
  }

  const questions = new Map<string, string[]>();
  const out = essays.map((e): CheckEssay => {
    const v = latest.get(e.id);
    const row = v ? textById.get(v.id) : undefined;
    const draft = row ? DraftSchema.safeParse(row.content) : null;
    // A version saved without rich text is read as one plain answer.
    const answers = draft?.success ? draft.data.answers.map((a) => ({ question: a.question, text: docToText(a.doc) })) : row ? [{ question: row.questions?.[0] ?? "", text: row.draft_text }] : [];
    questions.set(e.id, answers.map((a) => a.question));
    return {
      id: e.id, universityId: e.university_id, partId: e.part_id, slot: e.slot, kind: e.type as EssayKind, focus: isFocus(e.focus) ? e.focus : "other",
      title: e.title, limitValue: e.limit_value, limitUnit: isUnit(e.limit_unit) ? e.limit_unit : null, status: e.status, updatedAt: e.updated_at,
      latest: v ? { number: v.number, wordCount: v.word_count, charCount: v.char_count, savedAt: v.saved_at } : null,
      texts: answers.map((a) => a.text),
      topics: v ? (topicsById.get(v.id) ?? null) : null,
    };
  });
  return { essays: out, questions };
}

/** Everything one check needs. null = no such university. */
export async function loadCheckData(db: Db, student: Student, slug: string): Promise<CheckData | null> {
  const { data: u } = await db.from("universities").select("id, slug, name, country_code").eq("slug", slug).maybeSingle<{ id: string; slug: string; name: string; country_code: string | null }>();
  if (!u) return null;
  const me = student.profileId;
  const [parts, deadlines, requirements, essays, activities, honors, projects, tasks, names] = await Promise.all([
    db.from("application_parts").select("*").eq("university_id", u.id).returns<PartRow[]>(),
    db.from("deadlines").select("*").eq("university_id", u.id).returns<DeadlineRow[]>(),
    db.from("requirements").select("type, policy, minimum, program_id").eq("university_id", u.id).returns<{ type: string; policy: string; minimum: number | string | null; program_id: string | null }[]>(),
    loadEssays(db, me, u.id),
    db.from("activities").select("id, name, role, start_date, end_date, hours_per_week, weeks_per_year, number_result, recognition").eq("profile_id", me).order("sort_order").limit(LIMITS.activities).returns<ActivityRow[]>(),
    db.from("honors").select("id, title, level, year").eq("profile_id", me).order("year", { ascending: false }).limit(LIMITS.honors).returns<{ id: string; title: string; level: string | null; year: number | null }[]>(),
    db.from("portfolio_items").select("id, title, role, date, level").eq("profile_id", me).order("sort_order").limit(LIMITS.projects).returns<{ id: string; title: string; role: string | null; date: string | null; level: string | null }[]>(),
    // Letters come from the roadmap tasks (spec 2.6 Part 4), for example "Ask for recommendation letters for MIT".
    db.from("tasks").select("status, due_date").eq("profile_id", me).eq("university_id", u.id).ilike("title", "%recommendation%").returns<{ status: string; due_date: string | null }[]>(),
    loadNameIndex(),
  ]);
  for (const r of [parts, deadlines, requirements, activities, honors, projects, tasks]) if (r.error) throw new Error(`Database read failed: ${r.error.message}`);

  const activityRows = activities.data ?? [];
  // A rule for the whole university comes before a rule for one program.
  const reqs = [...(requirements.data ?? [])].sort((a, b) => Number(a.program_id != null) - Number(b.program_id != null));
  const input: ApplicationCheckInput = {
    university: { id: u.id, slug: u.slug, name: u.name, countryCode: u.country_code, parts: parts.data ?? [], deadlines: deadlines.data ?? [], sources: {} },
    requirements: reqs.map((r) => ({ type: r.type, policy: r.policy, minimum: num(r.minimum) })),
    essays: essays.essays,
    tests: student.input.tests,
    activities: activityRows.map((a) => ({ id: a.id, name: a.name, role: a.role, startDate: a.start_date, endDate: a.end_date })),
    letterTasks: (tasks.data ?? []).map((t) => ({ status: t.status, dueDate: t.due_date })),
    names,
    entryYear: student.input.entryYear,
    today: todayIso(student.timeZone),
  };
  const check = applicationCheck(input);

  // The AI gets this university's written essays and the student's short list fields: never a name, an email, a
  // school or the student's own descriptions (spec 6.6, 6.9).
  const written = essays.essays.filter((e) => check.essays[e.id]);
  const items: StoryItem[] = [
    ...activityRows.map((a, i): StoryItem => ({
      key: `a${i + 1}`, kind: "activity", name: a.name.slice(0, LIMITS.name), role: cut(a.role, LIMITS.role), start: a.start_date, end: a.end_date,
      hoursPerWeek: num(a.hours_per_week), weeksPerYear: num(a.weeks_per_year), result: cut(a.number_result, LIMITS.detail), recognition: cut(a.recognition, LIMITS.detail), level: null, year: null,
    })),
    ...(honors.data ?? []).map((h, i): StoryItem => ({
      key: `h${i + 1}`, kind: "honor", name: h.title.slice(0, LIMITS.name), role: null, start: null, end: null, hoursPerWeek: null, weeksPerYear: null, result: null, recognition: null, level: h.level, year: h.year,
    })),
    ...(projects.data ?? []).map((p, i): StoryItem => ({
      key: `p${i + 1}`, kind: "project", name: p.title.slice(0, LIMITS.name), role: cut(p.role, LIMITS.role), start: p.date, end: null, hoursPerWeek: null, weeksPerYear: null, result: null, recognition: null, level: p.level, year: null,
    })),
  ];
  const story: StoryAiContext = {
    university: universityShortName(u.name),
    major: majorName(student.input.majorGroup),
    essays: written.map((e, i) => ({
      key: `e${i + 1}`, essayId: e.id, name: essayName(check.essays[e.id]),
      answers: e.texts.map((text, n) => ({ question: essays.questions.get(e.id)?.[n] ?? "", text })),
    })),
    items,
  };
  return { university: { id: u.id, slug: u.slug, name: u.name }, check, story };
}

// ---- The stored AI result (checks, kind "application", spec 7.3) ----

/** The model version of the key, or null when the AI is not set up. The story check uses the Coach's model. */
export function storyModelVersion(): string | null {
  const env = readAiEnv();
  return env ? `story=${essayModels().coach ?? env.advisorModel}` : null;
}

/** sha256 of everything that changes the answer: the essays, the lists, the prompt and the model (spec 6.9). */
export function storyInputKey(data: CheckData, modelVersion: string): string {
  const key = { prompt: STORY_AI.promptVersion, model: modelVersion, university: data.university.id, story: data.story };
  return createHash("sha256").update(JSON.stringify(key)).digest("hex");
}

export async function findStoredStory(db: Db, profileId: string, universityId: string, key: string): Promise<StoryAiResult | null> {
  const { data } = await db
    .from("checks")
    .select("ai_result")
    .eq("profile_id", profileId)
    .eq("kind", "application")
    .eq("target_id", universityId)
    .eq("input_key", key)
    .not("ai_result", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ ai_result: unknown }>();
  const parsed = data ? StoryAiResultSchema.safeParse(data.ai_result) : null;
  return parsed?.success ? parsed.data : null;
}

export function storyView(result: StoryAiResult, data: CheckData, origin: "new" | "stored"): StoryState {
  return { status: "ready", origin, lines: storyLines(result.findings, data.check.essays, data.check.lines) };
}

// ---- The page ----

/** The checklist for the university with this slug. `aiReady` = the AI service can run the story check. */
export async function loadApplicationCheck(slug: unknown, deps: { aiReady: boolean }): Promise<StudioResult<ApplicationCheckView>> {
  const parsed = SlugInput.safeParse(slug);
  if (!parsed.success) return { ok: false, error: "not_found" };
  const student = await getStudent();
  if (!student) return { ok: false, error: "no_student" };
  try {
    const db = await createClient();
    const data = await loadCheckData(db, student, parsed.data);
    if (!data) return { ok: false, error: "not_found" };
    const view = (story: StoryState): StudioResult<ApplicationCheckView> => ({ ok: true, data: { university: { slug: data.university.slug, name: data.university.name }, lines: data.check.lines, story } });
    if (!data.story.essays.length) return view({ status: "no_essays" });
    const modelVersion = storyModelVersion();
    const stored = modelVersion ? await findStoredStory(db, student.profileId, data.university.id, storyInputKey(data, modelVersion)) : null;
    if (stored) return view(storyView(stored, data, "stored"));
    return view(modelVersion && deps.aiReady ? { status: "not_run" } : { status: "unavailable" });
  } catch (error) {
    console.error("[studio] could not load the application check:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { ok: false, error: "failed" };
  }
}
