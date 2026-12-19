// What an essay check and a saved version need from the database (spec 2.6, 6.9). Server only.
// Public data (universities, "What you must send") and the student's own rows, read with the session (RLS).
// The profile summary for the AI has the major, activity names, roles and dates, and honors: never the name,
// email, school or the student's own descriptions (spec 6.6, 6.9).
import "server-only";
import { createClient as createPublicClient } from "@supabase/supabase-js";
import { majorName } from "@/ai/profile";
import { EXPLORER, MATCHING_DATA_TIER } from "@/config/settings";
import { createClient } from "@/lib/supabase/server";
import type { EssayAiContext } from "@/ai/essay-prompts";
import type { OtherEssay } from "@/logic/essay-checks";
import { programsForEssay, type ProgramRow } from "@/logic/essay-context";
import { isEssayPart, kindForPart, type EssayKind } from "@/logic/essay-kinds";
import { COMMON_SHORT_NAMES, buildNameIndex, shortUniversityName, type NameIndex } from "@/logic/essay-names";

type Db = Awaited<ReturnType<typeof createClient>>;

// ---- Every university name, for "this essay names another university" (spec 2.6) ----

/** Read with the public key and no cookies, like the Explorer index: one student's session never breaks it. */
function publicClient() {
  return createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const PAGE_ROWS = 1000;

async function readNames(): Promise<NameIndex> {
  const db = publicClient();
  const rows: { id: string; name: string }[] = [];
  for (let from = 0; ; from += PAGE_ROWS) {
    const { data, error } = await db.from("universities").select("id, name").order("id").range(from, from + PAGE_ROWS - 1);
    if (error) throw new Error(`Database read failed: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_ROWS) break;
  }
  return buildNameIndex(rows);
}

type CachedNames = { promise: Promise<NameIndex>; expires: number };
const globalNames = globalThis as typeof globalThis & { __ttpEssayNames?: CachedNames | null };

/** The names change only when the import script runs, so they are read at most once every few minutes. */
export function loadNameIndex(): Promise<NameIndex> {
  const cached = globalNames.__ttpEssayNames;
  if (cached && cached.expires > Date.now()) return cached.promise;
  const promise = readNames();
  const entry = { promise, expires: Date.now() + EXPLORER.indexTtlMs };
  globalNames.__ttpEssayNames = entry;
  promise.catch(() => {
    if (globalNames.__ttpEssayNames === entry) globalNames.__ttpEssayNames = null;
  });
  return promise;
}

// ---- The university and the "What you must send" part an essay is for ----

export interface EssayTarget {
  university: { id: string; name: string; countryCode: string | null; country: string | null; programs: string[] } | null;
  part: { id: string; universityId: string; kind: EssayKind; limitValue: number | null; limitUnit: string | null; requiredTopics: string[] } | null;
}

const PROGRAM_ROWS = 300;
const PROGRAMS_FOR_AI = 8;

/**
 * null = the part or university does not exist, the part is not an essay, or they do not belong together.
 * `majors` (the student's major groups) put the programs the student may write about first.
 */
export async function loadEssayTarget(
  db: Db,
  input: { partId?: string | null; universityId?: string | null },
  majors: readonly (string | null)[] = [],
): Promise<EssayTarget | null> {
  let universityId = input.universityId ?? null;
  let part: EssayTarget["part"] = null;
  let partName: string | null = null;
  if (input.partId) {
    const { data } = await db
      .from("application_parts")
      .select("id, university_id, part, limit_value, limit_unit, required_topics")
      .eq("id", input.partId)
      .maybeSingle<{ id: string; university_id: string; part: string; limit_value: number | null; limit_unit: string | null; required_topics: string[] | null }>();
    if (!data || !isEssayPart(data.part) || (universityId && universityId !== data.university_id)) return null;
    universityId = data.university_id;
    partName = data.part;
    part = { id: data.id, universityId: data.university_id, kind: "personal_statement", limitValue: data.limit_value, limitUnit: data.limit_unit, requiredTopics: data.required_topics ?? [] };
  }
  if (!universityId) return { university: null, part: null };

  const [university, programs] = await Promise.all([
    db.from("universities").select("id, name, country_code, country, data_tier").eq("id", universityId)
      .maybeSingle<{ id: string; name: string; country_code: string | null; country: string | null; data_tier: string }>(),
    db.from("programs").select("name, major_group").eq("university_id", universityId).eq("degree_level", "bachelor").order("name").limit(PROGRAM_ROWS).returns<ProgramRow[]>(),
  ]);
  if (!university.data) return null;
  const u = university.data;
  const facts = programsForEssay({ programs: programs.data ?? [], checked: u.data_tier === MATCHING_DATA_TIER, majors, max: PROGRAMS_FOR_AI });
  return {
    university: { id: u.id, name: u.name, countryCode: u.country_code, country: u.country, programs: facts },
    part: part && partName ? { ...part, kind: kindForPart(partName, u.country_code) ?? "personal_statement" } : null,
  };
}

// ---- The short profile summary for the AI (spec 6.9) ----

const ACTIVITY_LIMIT = 15;
const HONOR_LIMIT = 10;

export async function loadProfileSummary(db: Db, profileId: string): Promise<EssayAiContext["profile"]> {
  const [profile, activities, honors] = await Promise.all([
    db.from("profiles").select("major, second_major").eq("id", profileId).maybeSingle<{ major: string | null; second_major: string | null }>(),
    db.from("activities").select("name, role, start_date, end_date").eq("profile_id", profileId).order("sort_order").limit(ACTIVITY_LIMIT)
      .returns<{ name: string; role: string | null; start_date: string | null; end_date: string | null }[]>(),
    db.from("honors").select("title, level, year").eq("profile_id", profileId).order("year", { ascending: false }).limit(HONOR_LIMIT)
      .returns<{ title: string; level: string | null; year: number | null }[]>(),
  ]);
  const major = profile.data?.major ?? null;
  const second = profile.data?.second_major ?? null;
  return {
    major: majorName(major),
    secondMajor: second && second !== major ? majorName(second) : null,
    activities: (activities.data ?? []).map((a) => ({ name: a.name.slice(0, 100), role: a.role?.slice(0, 80) ?? null, start: a.start_date, end: a.end_date })),
    honors: (honors.data ?? []).map((h) => ({ title: h.title.slice(0, 100), level: h.level, year: h.year })),
  };
}

// ---- The student's other saved essays, for "the same sentences" (spec 2.6) ----

export async function loadOtherEssays(db: Db, profileId: string, exceptEssayId: string | null): Promise<OtherEssay[]> {
  const { data: essays } = await db
    .from("essays")
    .select("id, type, title, university:universities(name)")
    .eq("profile_id", profileId)
    .returns<{ id: string; type: EssayKind; title: string | null; university: { name: string } | null }[]>();
  const others = (essays ?? []).filter((e) => e.id !== exceptEssayId);
  if (!others.length) return [];
  const { data: versions } = await db
    .from("essay_versions")
    .select("essay_id, number, draft_text")
    .in("essay_id", others.map((e) => e.id))
    .order("number", { ascending: false })
    .returns<{ essay_id: string; number: number; draft_text: string }[]>();
  const latest = new Map<string, string>();
  for (const v of versions ?? []) if (!latest.has(v.essay_id)) latest.set(v.essay_id, v.draft_text);
  return others.flatMap((e) => {
    const text = latest.get(e.id);
    return text ? [{ id: e.id, universityName: e.university ? shortName(e.university.name) : null, kind: e.type, title: e.title, texts: [text] }] : [];
  });
}

/** "MIT" reads better than the full name in "your MIT answer". */
function shortName(name: string): string {
  return COMMON_SHORT_NAMES[name]?.[0] ?? shortUniversityName(name);
}
