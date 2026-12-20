// The essay list of the Essay Studio (spec 2.6 Part 1 "Essay list"): one row for each essay the student must write,
// grouped by university. The rows come from "What you must send" (spec 5.6, application_parts) and from the essays
// the student saved. Each row has the real limit and its official link, the deadline and the status.
// Pure: the service loads the rows, this file decides.
import type { DeadlineRow, PartRow, SourceRow } from "./evaluate";
import { UCAS_RULES, answerCount, kindForPart, type EssayFocus, type EssayKind, type EssayPart, type LimitUnit } from "./essay-kinds";
import { daysBetween } from "./reminders";

export type EssayStatus = "not_started" | "draft" | "checked" | "final";
export type Requirement = "required" | "recommended" | "optional" | "not_stated" | "own";

/** A university the student is applying to, with its public data. */
export interface StudioUniversity {
  id: string;
  slug: string;
  name: string;
  countryCode: string | null;
  /** Why it is on the list: in Matches, saved by the student, opened by a path the student chose, or it has an essay. */
  reason: "match" | "saved" | "path" | "has_essay";
  parts: readonly PartRow[];
  deadlines: readonly DeadlineRow[];
  sources: Readonly<Record<string, SourceRow>>;
}

/** An essay the student saved (essays + its latest essay_versions row). */
export interface SavedEssay {
  id: string;
  universityId: string | null;
  partId: string | null;
  slot: number;
  kind: EssayKind;
  focus: EssayFocus;
  title: string | null;
  limitValue: number | null;
  limitUnit: LimitUnit | null;
  status: "draft" | "checked" | "final";
  updatedAt: string;
  latest: { number: number; wordCount: number; charCount: number | null; savedAt: string } | null;
}

export interface SourceLink {
  url: string;
  title: string | null;
  status: SourceRow["status"] | "verified";
  checkedOn: string;
}

/** null = Not confirmed: the screen says so and lets the student enter the limit (spec 5.6). */
export interface ResolvedLimit {
  value: number;
  unit: LimitUnit;
  /** published = our checked data, form = the UCAS rules, student = entered by the student. */
  origin: "published" | "form" | "student";
}

export interface DeadlineInfo {
  date: string;
  round: string;
  daysLeft: number;
  yearConfirmed: boolean;
  source: SourceLink | null;
}

export interface EssayListRow {
  /** Stable key for the screen: the part and slot, or the saved essay. */
  key: string;
  essayId: string | null;
  partId: string | null;
  slot: number;
  kind: EssayKind;
  focus: EssayFocus;
  title: string | null;
  requirement: Requirement;
  /** How many essays the part asks for. null = Not confirmed (for example MIT's short answers). */
  partCount: number | null;
  limit: ResolvedLimit | null;
  /** The published limit, also when the student entered another one. */
  publishedLimit: ResolvedLimit | null;
  /** The official page for this part (spec 2.6: "we show the official link"). */
  source: SourceLink | null;
  /** Topics the university says the statement must cover (spec 5.6: MBZUAI, KFUPM). */
  topics: string[];
  status: EssayStatus;
  /** Words or characters of the latest saved version, in the unit of the limit. null = nothing saved. */
  progress: { count: number; unit: LimitUnit } | null;
  answers: number;
}

export interface EssayListGroup {
  university: { id: string; slug: string; name: string; reason: StudioUniversity["reason"] } | null;
  deadline: DeadlineInfo | null;
  rows: EssayListRow[];
}

const PART_ORDER: Record<EssayPart, number> = { personal_statement: 0, supplemental: 1, short_answers: 2 };
const REQUIREMENT_ORDER: Record<Requirement, number> = { required: 0, recommended: 1, optional: 2, not_stated: 3, own: 4 };
const LISTED_STATUSES = new Set(["required", "recommended", "optional"]);

function sourceLink(sources: Readonly<Record<string, SourceRow>>, id: string | null): SourceLink | null {
  const s = id ? sources[id] : undefined;
  return s ? { url: s.url, title: s.page_title, status: s.status, checkedOn: s.checked_on } : null;
}

export const UCAS_SOURCE: SourceLink ={ url: UCAS_RULES.totalSource, title: "UCAS personal statement", status: "verified", checkedOn: UCAS_RULES.checkedOn };

/** The next open application deadline for the student's entry year, like the match card (spec F5). */
export function nextDeadline(u: Pick<StudioUniversity, "deadlines" | "sources">, entryYear: number, today: string): DeadlineInfo | null {
  const next = u.deadlines
    .filter((d) => d.kind === "application" && d.entry_year === entryYear && d.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return null;
  return { date: next.date, round: next.round, daysLeft: daysBetween(today, next.date), yearConfirmed: next.year_confirmed, source: sourceLink(u.sources, next.source_id) };
}

/** The limit to count against: published first, then the UCAS rules, then the student's own (spec 5.6). */
export function resolveLimit(published: ResolvedLimit | null, essay: Pick<SavedEssay, "limitValue" | "limitUnit"> | null): ResolvedLimit | null {
  if (published) return published;
  if (essay?.limitValue != null && essay.limitUnit) return { value: essay.limitValue, unit: essay.limitUnit, origin: "student" };
  return null;
}

/** The limit from our data: the UCAS rules for a UCAS statement, else the part's published limit, else null. */
export function publishedLimit(kind: EssayKind, part: Pick<PartRow, "limit_value" | "limit_unit"> | null): ResolvedLimit | null {
  if (kind === "ucas") return { value: UCAS_RULES.totalMaxCharacters, unit: "characters", origin: "form" };
  if (part?.limit_value != null && (part.limit_unit === "words" || part.limit_unit === "characters")) return { value: part.limit_value, unit: part.limit_unit, origin: "published" };
  return null;
}

function status(essay: SavedEssay | null): EssayStatus {
  if (!essay?.latest) return "not_started";
  return essay.status;
}

function progress(essay: SavedEssay | null, limit: ResolvedLimit | null): EssayListRow["progress"] {
  const latest = essay?.latest;
  if (!latest) return null;
  if (limit?.unit === "characters") return latest.charCount == null ? null : { count: latest.charCount, unit: "characters" };
  return { count: latest.wordCount, unit: "words" };
}

function row(input: { kind: EssayKind; part: PartRow | null; slot: number; essay: SavedEssay | null; sources: Readonly<Record<string, SourceRow>> }): EssayListRow {
  const { kind, part, slot, essay } = input;
  const published = publishedLimit(kind, part);
  const limit = resolveLimit(published, essay);
  return {
    key: essay ? `essay:${essay.id}` : `part:${part?.id ?? "none"}:${slot}`,
    essayId: essay?.id ?? null,
    partId: part?.id ?? null,
    slot,
    kind: essay?.kind ?? kind,
    focus: essay?.focus ?? "other",
    title: essay?.title ?? null,
    requirement: part ? (part.status as Requirement) : "own",
    partCount: part?.count ?? null,
    limit,
    publishedLimit: published,
    source: kind === "ucas" ? UCAS_SOURCE : sourceLink(input.sources, part?.source_id ?? null),
    topics: part?.required_topics ?? [],
    status: status(essay),
    progress: progress(essay, limit),
    answers: answerCount(essay?.kind ?? kind),
  };
}

/** The rows of one university: each essay part (one row per slot) and then the student's own essays for it. */
function universityRows(u: StudioUniversity, essays: readonly SavedEssay[]): EssayListRow[] {
  const mine = essays.filter((e) => e.universityId === u.id);
  const parts = u.parts
    .filter((p) => LISTED_STATUSES.has(p.status) && kindForPart(p.part, u.countryCode) != null)
    .sort((a, b) => REQUIREMENT_ORDER[a.status as Requirement] - REQUIREMENT_ORDER[b.status as Requirement] || PART_ORDER[a.part as EssayPart] - PART_ORDER[b.part as EssayPart]);
  const rows: EssayListRow[] = [];
  for (const part of parts) {
    const kind = kindForPart(part.part, u.countryCode)!;
    const saved = mine.filter((e) => e.partId === part.id);
    // A part with no published count gets one row; the student may add more slots, which then appear here too.
    const slots = Math.max(part.count ?? 1, ...saved.map((e) => e.slot));
    for (let slot = 1; slot <= slots; slot++) {
      rows.push(row({ kind, part, slot, essay: saved.find((e) => e.slot === slot) ?? null, sources: u.sources }));
    }
  }
  const partIds = new Set(parts.map((p) => p.id));
  for (const essay of mine.filter((e) => !e.partId || !partIds.has(e.partId))) rows.push(row({ kind: essay.kind, part: null, slot: essay.slot, essay, sources: u.sources }));
  return rows;
}

/**
 * The essay list: one group per university (nearest deadline first, then by name), and a last group for essays
 * without a university (scholarship essays, UCAS).
 */
export function buildEssayList(input: { universities: readonly StudioUniversity[]; essays: readonly SavedEssay[]; entryYear: number; today: string }): EssayListGroup[] {
  const seen = new Set<string>();
  const groups: EssayListGroup[] = [];
  for (const u of input.universities) {
    if (seen.has(u.id)) continue;
    seen.add(u.id);
    groups.push({
      university: { id: u.id, slug: u.slug, name: u.name, reason: u.reason },
      deadline: nextDeadline(u, input.entryYear, input.today),
      rows: universityRows(u, input.essays),
    });
  }
  groups.sort((a, b) => (a.deadline?.date ?? "9999").localeCompare(b.deadline?.date ?? "9999") || (a.university?.name ?? "").localeCompare(b.university?.name ?? ""));

  const loose = input.essays.filter((e) => !e.universityId || !seen.has(e.universityId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (loose.length) groups.push({ university: null, deadline: null, rows: loose.map((essay) => row({ kind: essay.kind, part: null, slot: essay.slot, essay, sources: {} })) });
  return groups;
}

/** Counts for the top of the list: how many essays are not started, in draft, checked or final. */
export function listSummary(groups: readonly EssayListGroup[]): Record<EssayStatus, number> {
  const out: Record<EssayStatus, number> = { not_started: 0, draft: 0, checked: 0, final: 0 };
  for (const g of groups) for (const r of g.rows) out[r.status] += 1;
  return out;
}
