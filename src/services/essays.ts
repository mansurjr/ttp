// The essay list of the Essay Studio (spec 2.6 Part 1) and the universities on it. Server only.
// The student comes from the session; every read and write of private rows goes through RLS (own rows only).
// The universities are the student's Matches, the ones the student added to the Studio (saved_universities),
// the ones a chosen Next Best Move path opens (chosen_paths), and any university the student saved an essay for.
import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isRequestedMatch, type DeadlineRow, type PartRow, type SourceRow } from "@/logic/evaluate";
import { ESSAY_FOCUSES, ESSAY_KINDS, type EssayFocus, type EssayKind, type LimitUnit } from "@/logic/essay-kinds";
import { buildEssayList, listSummary, type EssayListGroup, type EssayStatus, type SavedEssay, type StudioUniversity } from "@/logic/studio-list";
import type { StudioResult } from "./essays-draft";
import { evaluateAll, getStudent, todayIso } from "./student";

type Db = Awaited<ReturnType<typeof createClient>>;

/** At most this many program IDs from chosen paths are looked up (one query, a short URL). */
const PATH_PROGRAMS = 100;

export interface StudioListView {
  groups: EssayListGroup[];
  summary: Record<EssayStatus, number>;
}

interface EssayRow {
  id: string; university_id: string | null; part_id: string | null; slot: number; type: string; focus: string; title: string | null;
  limit_value: number | null; limit_unit: string | null; status: SavedEssay["status"]; updated_at: string;
}

const isKind = (v: string): v is EssayKind => (ESSAY_KINDS as readonly string[]).includes(v);
const isFocus = (v: string): v is EssayFocus => (ESSAY_FOCUSES as readonly string[]).includes(v);
const isUnit = (v: string | null): v is LimitUnit => v === "words" || v === "characters";

/** The student's saved essays with their latest version (no draft text: the list does not need it). */
async function loadSavedEssays(db: Db, profileId: string): Promise<SavedEssay[]> {
  const { data: essays, error } = await db
    .from("essays")
    .select("id, university_id, part_id, slot, type, focus, title, limit_value, limit_unit, status, updated_at")
    .eq("profile_id", profileId)
    .returns<EssayRow[]>();
  if (error) throw new Error(`Database read failed: ${error.message}`);
  if (!essays?.length) return [];
  const { data: versions } = await db
    .from("essay_versions")
    .select("essay_id, number, word_count, char_count, saved_at")
    .in("essay_id", essays.map((e) => e.id))
    .order("number", { ascending: false })
    .returns<{ essay_id: string; number: number; word_count: number; char_count: number | null; saved_at: string }[]>();
  const latest = new Map<string, SavedEssay["latest"]>();
  for (const v of versions ?? []) {
    if (!latest.has(v.essay_id)) latest.set(v.essay_id, { number: v.number, wordCount: v.word_count, charCount: v.char_count, savedAt: v.saved_at });
  }
  return essays.flatMap((e) =>
    isKind(e.type)
      ? [{
          id: e.id, universityId: e.university_id, partId: e.part_id, slot: e.slot, kind: e.type, focus: isFocus(e.focus) ? e.focus : "other",
          title: e.title, limitValue: e.limit_value, limitUnit: isUnit(e.limit_unit) ? e.limit_unit : null, status: e.status, updatedAt: e.updated_at,
          latest: latest.get(e.id) ?? null,
        }]
      : [],
  );
}

/** Universities of the programs that a Next Best Move path the student chose opens (chosen_paths, spec 2.4). */
async function loadPathUniversities(db: Db, profileId: string): Promise<string[]> {
  const { data: paths } = await db.from("chosen_paths").select("opened_program_ids").eq("profile_id", profileId).returns<{ opened_program_ids: string[] | null }[]>();
  const programIds = [...new Set((paths ?? []).flatMap((p) => p.opened_program_ids ?? []))];
  if (!programIds.length) return [];
  const { data: programs } = await db.from("programs").select("university_id").in("id", programIds.slice(0, PATH_PROGRAMS)).returns<{ university_id: string }[]>();
  return [...new Set((programs ?? []).map((p) => p.university_id))];
}

/** Universities that are not in the checked data (an essay for another university): their rows, read directly. */
async function loadOtherUniversities(db: Db, ids: readonly string[]): Promise<Omit<StudioUniversity, "reason">[]> {
  if (!ids.length) return [];
  const [universities, parts, deadlines] = await Promise.all([
    db.from("universities").select("id, slug, name, country_code").in("id", ids).returns<{ id: string; slug: string; name: string; country_code: string | null }[]>(),
    db.from("application_parts").select("*").in("university_id", ids).returns<PartRow[]>(),
    db.from("deadlines").select("*").in("university_id", ids).returns<DeadlineRow[]>(),
  ]);
  const sourceIds = [...new Set([...(parts.data ?? []), ...(deadlines.data ?? [])].map((r) => r.source_id).filter((id): id is string => !!id))];
  const { data: sources } = sourceIds.length ? await db.from("sources").select("*").in("id", sourceIds).returns<SourceRow[]>() : { data: [] as SourceRow[] };
  const byId = Object.fromEntries((sources ?? []).map((s) => [s.id, s]));
  return (universities.data ?? []).map((u) => ({
    id: u.id, slug: u.slug, name: u.name, countryCode: u.country_code,
    parts: (parts.data ?? []).filter((p) => p.university_id === u.id),
    deadlines: (deadlines.data ?? []).filter((d) => d.university_id === u.id),
    sources: byId,
  }));
}

/** The essay list of the student in this session (spec 2.6 "Essay list"). */
export async function listStudioEssays(): Promise<StudioResult<StudioListView>> {
  const student = await getStudent();
  if (!student) return { ok: false, error: "no_student" };
  try {
    const db = await createClient();
    const [{ items }, saved, paths, essays] = await Promise.all([
      evaluateAll(student.input),
      db.from("saved_universities").select("university_id").eq("profile_id", student.profileId).returns<{ university_id: string }[]>(),
      loadPathUniversities(db, student.profileId),
      loadSavedEssays(db, student.profileId),
    ]);
    const reasons = new Map<string, StudioUniversity["reason"]>();
    const add = (id: string, reason: StudioUniversity["reason"]) => {
      if (!reasons.has(id)) reasons.set(id, reason);
    };
    for (const { record, card } of items) if (isRequestedMatch(card)) add(record.university.id, "match");
    for (const row of saved.data ?? []) add(row.university_id, "saved");
    for (const id of paths) add(id, "path");
    for (const e of essays) if (e.universityId) add(e.universityId, "has_essay");

    const checked = new Map(items.map(({ record }) => [record.university.id, record]));
    const fromChecked: StudioUniversity[] = [...reasons].flatMap(([id, reason]) => {
      const r = checked.get(id);
      return r ? [{ id, slug: r.university.slug, name: r.university.name, countryCode: r.university.country_code, reason, parts: r.parts, deadlines: r.deadlines, sources: r.sources }] : [];
    });
    const others = await loadOtherUniversities(db, [...reasons.keys()].filter((id) => !checked.has(id)));
    const universities = [...fromChecked, ...others.map((u) => ({ ...u, reason: reasons.get(u.id) ?? "has_essay" }))];

    const groups = buildEssayList({ universities, essays, entryYear: student.input.entryYear, today: todayIso(student.timeZone) });
    return { ok: true, data: { groups, summary: listSummary(groups) } };
  } catch (error) {
    console.error("[studio] could not load the essay list:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { ok: false, error: "failed" };
  }
}

// ---- Universities the student adds to the Studio (saved_universities, spec 7.3) ----

const UniversityInput = z.object({ universityId: z.uuid() });

/** Adds a university to the essay list (for one that is not in Matches). Adding it twice is fine. */
export async function addStudioUniversity(body: unknown): Promise<StudioResult<{ universityId: string }>> {
  const parsed = UniversityInput.safeParse(body);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const student = await getStudent();
  if (!student) return { ok: false, error: "no_student" };
  const db = await createClient();
  const { data: university } = await db.from("universities").select("id").eq("id", parsed.data.universityId).maybeSingle<{ id: string }>();
  if (!university) return { ok: false, error: "not_found" };
  const { error } = await db
    .from("saved_universities")
    .upsert({ profile_id: student.profileId, university_id: university.id, status: "applying" }, { onConflict: "profile_id,university_id", ignoreDuplicates: true });
  if (error) {
    console.error("[studio] could not add the university:", error.code ?? "unknown");
    return { ok: false, error: "failed" };
  }
  return { ok: true, data: { universityId: university.id } };
}

/** Takes a university off the list. Saved essays stay, so the university still shows while it has one. */
export async function removeStudioUniversity(body: unknown): Promise<StudioResult<{ universityId: string }>> {
  const parsed = UniversityInput.safeParse(body);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const student = await getStudent();
  if (!student) return { ok: false, error: "no_student" };
  const db = await createClient();
  const { error } = await db.from("saved_universities").delete().eq("profile_id", student.profileId).eq("university_id", parsed.data.universityId);
  if (error) {
    console.error("[studio] could not remove the university:", error.code ?? "unknown");
    return { ok: false, error: "failed" };
  }
  return { ok: true, data: { universityId: parsed.data.universityId } };
}
