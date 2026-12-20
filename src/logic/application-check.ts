// The Application Check for one university (spec 2.6 Part 4, F38): one checklist over "What you must send" (5.6),
// the saved essays, the tests, the activity list and the deadline. Each line is Ready, Fix or Check yourself, with a
// link to the place to fix it. This file makes the code lines; the AI lines of the "one story" check join the story
// section (application-check-story.ts storyLines). It looks for missing parts and contradictions only: no line
// predicts admission (spec 1.6 rule 3). Pure: the service loads the rows, the words are in
// src/content/application-check.ts.
import { ROADMAP_DAYS_BEFORE_DEADLINE } from "@/config/settings";
import { storyConflicts, type CheckActivity, type StoryConflict } from "./application-check-story";
import { instantChecks } from "./essay-checks";
import { isEssayPart, type EssayKind, type LimitUnit } from "./essay-kinds";
import { shortUniversityName, type NameIndex } from "./essay-names";
import type { PartRow } from "./evaluate";
import type { StudentProfile } from "./matching";
import { buildEssayList, nextDeadline, type EssayListRow, type Requirement, type SavedEssay, type StudioUniversity } from "./studio-list";

export type LineStatus = "ready" | "fix" | "check";
/** The order of the counts at the top: what to fix first. */
export const LINE_STATUSES: readonly LineStatus[] = ["fix", "check", "ready"];
export const CHECK_SECTIONS = ["parts", "essays", "tests", "story", "deadline"] as const;
export type CheckSection = (typeof CHECK_SECTIONS)[number];

export type UniversitySection = "what-to-send" | "requirements" | "deadlines";
/** Where a line sends the student: the essay, the profile, the university page, or the activity list. */
export type LineLink =
  | { to: "essay"; essayId: string | null; partId: string | null; slot: number }
  | { to: "profile" }
  | { to: "university"; section: UniversitySection }
  | { to: "activities" };

/** An essay as a line names it: "Short answer 2", or the student's own title. */
export interface EssayRef {
  /** null = not started yet. */
  id: string | null;
  partId: string | null;
  kind: EssayKind;
  slot: number;
  /** true = the part asks for more than one, so the name gets its number. */
  numbered: boolean;
  title: string | null;
}

type Listed = "required" | "recommended" | "optional";
export type NonEssayPart = "resume" | "achievements" | "portfolio" | "video" | "exam" | "interview";
export type EnglishTest = "ielts" | "toefl_ibt_2026" | "toefl_ibt_legacy" | "duolingo";
export type TopicStatus = "covered" | "partly" | "missing";

export type LineFact =
  | { code: "essay_missing"; essay: EssayRef; requirement: Requirement }
  | { code: "essay_draft"; essay: EssayRef; saved: "draft" | "checked" }
  | { code: "essay_final"; essay: EssayRef }
  | { code: "essay_count_unknown"; part: EssayKind; started: number }
  /** We have no checked "What you must send" for this university (spec 1.6 rule 2: Not confirmed, never "nothing"). */
  | { code: "parts_unknown" }
  | { code: "part"; part: NonEssayPart; requirement: Listed }
  | { code: "letters"; requirement: Listed; count: number | null; task: "done" | "open" | "none"; due: string | null }
  | { code: "limit"; essay: EssayRef; unit: LimitUnit; count: number; limit: number | null; over: number; total: boolean }
  | { code: "ucas_short"; essay: EssayRef; answer: number; count: number; minimum: number }
  /** names = other universities the essay names; empty = none. forName = the short name of this university. */
  | { code: "names"; essay: EssayRef; forName: string; names: string[]; ucas: boolean }
  | { code: "topic"; essay: EssayRef; topic: string; covered: TopicStatus }
  | { code: "topics_unchecked"; essay: EssayRef; topics: string[] }
  /** have = null: no score of a test the university lists. otherTest = the student has another English test. */
  | { code: "english"; test: EnglishTest; policy: "required" | "recommended"; need: number | null; have: number | null; otherTest: boolean }
  | { code: "sat"; policy: "required" | "recommended" | "optional" | "unknown"; need: number | null; have: number | null }
  | { code: "tests_none" }
  | { code: "story_years"; essay: EssayRef; quote: string; claimed: number; activity: string; startYear: number }
  | { code: "story_since"; essay: EssayRef; quote: string; claimedYear: number; activity: string; startYear: number }
  | { code: "story_role"; essay: EssayRef; quote: string; essayRole: string; listRole: string; activity: string }
  | { code: "story_clear" }
  | { code: "story_no_essays" }
  | { code: "activities_empty" }
  | { code: "deadline"; date: string; round: string; daysLeft: number; yearConfirmed: boolean; time: string | null; timezone: string | null }
  | { code: "deadline_unknown" }
  | { code: "deadline_passed"; date: string; entryYear: number }
  | { code: "ai_contradiction"; essay: EssayRef; text: string; quote: string }
  | { code: "ai_same_story"; essays: EssayRef[]; text: string }
  | { code: "ai_not_mentioned"; item: string; text: string };

export type CheckLine = LineFact & { id: string; section: CheckSection; status: LineStatus; link: LineLink | null };

/** A saved essay for this university, with what the check reads from its latest version. */
export interface CheckEssay extends SavedEssay {
  /** The plain text of each answer of the latest saved version (one, or three for UCAS). */
  texts: string[];
  /** The required topics from the check saved with the latest version, or null when it was not checked. */
  topics: { topic: string; status: TopicStatus }[] | null;
}

export interface TestRequirement {
  type: string;
  policy: string;
  minimum: number | null;
}

export interface ApplicationCheckInput {
  university: Omit<StudioUniversity, "reason">;
  requirements: readonly TestRequirement[];
  /** The student's essays for this university only. */
  essays: readonly CheckEssay[];
  /** Only tests the student has taken (spec F3: "not taken" is missing, never 0). */
  tests: StudentProfile["tests"];
  activities: readonly CheckActivity[];
  /** Roadmap tasks for this university about recommendation letters (spec 2.6 Part 4: "from the roadmap tasks"). */
  letterTasks: readonly { status: string; dueDate: string | null }[];
  names: NameIndex;
  entryYear: number;
  today: string;
}

export interface ApplicationCheck {
  lines: CheckLine[];
  /** Every saved essay with text, by ID, for the AI part and its lines. */
  essays: Record<string, EssayRef>;
}

export const essayLink = (ref: Pick<EssayRef, "id" | "partId" | "slot">): LineLink => ({ to: "essay", essayId: ref.id, partId: ref.partId, slot: ref.slot });
const universityLink = (section: UniversitySection): LineLink => ({ to: "university", section });
const hasText = (e: CheckEssay | undefined): e is CheckEssay => !!e?.latest && e.texts.some((t) => t.trim());

// ---- What you must send ----

function refOf(row: EssayListRow, rows: readonly EssayListRow[]): EssayRef {
  const siblings = row.partId ? rows.filter((r) => r.partId === row.partId).length : 1;
  return { id: row.essayId, partId: row.partId, kind: row.kind, slot: row.slot, numbered: siblings > 1 || row.slot > 1 || (row.partCount ?? 1) > 1, title: row.title };
}

function essayPartLines(rows: readonly EssayListRow[], refs: Map<string, EssayRef>): CheckLine[] {
  const out: CheckLine[] = [];
  const counted = new Set<string>();
  for (const row of rows) {
    if (row.requirement === "own" || !row.partId) continue;
    const essay = refs.get(row.key)!;
    const base = { section: "parts" as const, link: essayLink(essay) };
    // Short answers without a published count: the student checks how many the application asks for (spec 5.6, MIT).
    if (row.kind === "short_answer" && row.partCount == null && !counted.has(row.partId)) {
      counted.add(row.partId);
      const started = rows.filter((r) => r.partId === row.partId && r.status !== "not_started").length;
      out.push({ id: `count:${row.partId}`, section: "parts", status: "check", link: universityLink("what-to-send"), code: "essay_count_unknown", part: row.kind, started });
    }
    const id = `part:${row.partId}:${row.slot}`;
    if (row.status === "not_started") out.push({ id, ...base, status: row.requirement === "required" ? "fix" : "check", code: "essay_missing", essay, requirement: row.requirement });
    else if (row.status === "final") out.push({ id, ...base, status: "ready", code: "essay_final", essay });
    else out.push({ id, ...base, status: "check", code: "essay_draft", essay, saved: row.status });
  }
  return out;
}

const LISTED = new Set(["required", "recommended", "optional"]);
const NON_ESSAY_PARTS: readonly string[] = ["resume", "achievements", "portfolio", "video", "exam", "interview"];

function otherPartLines(parts: readonly PartRow[], letterTasks: ApplicationCheckInput["letterTasks"]): CheckLine[] {
  return parts
    .filter((p) => LISTED.has(p.status) && !isEssayPart(p.part))
    .flatMap((p): CheckLine[] => {
      const requirement = p.status as Listed;
      const link = universityLink("what-to-send");
      if (p.part === "recommendation") {
        // Only the roadmap knows about letters. A task that is not done, or no task, is for the student to check.
        const done = letterTasks.some((t) => t.status === "done");
        const open = letterTasks.find((t) => t.status !== "done");
        const task = done ? "done" : open ? "open" : "none";
        return [{ id: `part:${p.id}`, section: "parts", status: done ? "ready" : "check", link, code: "letters", requirement, count: p.count, task, due: open?.dueDate ?? null }];
      }
      if (!NON_ESSAY_PARTS.includes(p.part)) return [];
      // Code cannot see a resume, a video or an exam booking, so these are always for the student to check.
      return [{ id: `part:${p.id}`, section: "parts", status: "check", link, code: "part", part: p.part as NonEssayPart, requirement }];
    });
}

// ---- Essays: limits, names, required topics ----

function essayLines(row: EssayListRow, essay: CheckEssay, ref: EssayRef, input: ApplicationCheckInput): CheckLine[] {
  const u = input.university;
  const link = essayLink(ref);
  const base = { section: "essays" as const, link };
  const checks = instantChecks({
    kind: row.kind,
    answers: essay.texts,
    limit: row.limit ? { value: row.limit.value, unit: row.limit.unit } : null,
    forUniversity: { id: u.id, name: u.name },
    names: input.names,
    otherEssays: [],
  });
  const out: CheckLine[] = [];
  let names: CheckLine | null = null;
  for (const c of checks) {
    if (c.code === "length") {
      const status = c.limit == null ? "check" : c.over ? "fix" : "ready";
      out.push({ id: `limit:${essay.id}`, ...base, status, code: "limit", essay: ref, unit: c.unit, count: c.count, limit: c.limit, over: c.over, total: c.total });
    } else if (c.code === "ucas_answer_short") {
      out.push({ id: `ucas:${essay.id}:${c.answer}`, ...base, status: "fix", code: "ucas_short", essay: ref, answer: c.answer, count: c.count, minimum: c.minimum });
    } else if (c.code === "ucas_names_university") {
      names = { id: `names:${essay.id}`, ...base, status: "fix", code: "names", essay: ref, forName: shortUniversityName(u.name), names: c.names, ucas: true };
    } else if (c.code === "other_university") {
      // A name can be right ("a summer school at MIT"), so the student checks it (the same as the essay editor).
      names = { id: `names:${essay.id}`, ...base, status: "check", code: "names", essay: ref, forName: c.forName, names: c.names, ucas: false };
    }
  }
  out.push(names ?? { id: `names:${essay.id}`, ...base, status: "ready", code: "names", essay: ref, forName: shortUniversityName(u.name), names: [], ucas: row.kind === "ucas" });

  // Required topics (spec 5.6: MBZUAI, KFUPM) come from the essay check saved with the latest version (spec 2.6 Facts).
  if (row.topics.length) {
    const found = essay.topics ?? [];
    const unchecked: string[] = [];
    row.topics.forEach((topic, i) => {
      const hit = essay.topics ? found.find((t) => t.topic.trim().toLowerCase() === topic.trim().toLowerCase()) : undefined;
      if (!hit) return void unchecked.push(topic);
      const status = hit.status === "covered" ? "ready" : hit.status === "partly" ? "check" : "fix";
      out.push({ id: `topic:${essay.id}:${i}`, ...base, status, code: "topic", essay: ref, topic, covered: hit.status });
    });
    if (unchecked.length) out.push({ id: `topics:${essay.id}`, ...base, status: "check", code: "topics_unchecked", essay: ref, topics: unchecked });
  }
  return out;
}

// ---- Tests (spec 2.6 Part 4: "IELTS 6.5 is needed. You have 7.5.") ----

const ENGLISH: readonly EnglishTest[] = ["ielts", "toefl_ibt_2026", "toefl_ibt_legacy", "duolingo"];
const NEEDED = new Set(["required", "recommended"]);

/** The student's score on the same test and scale as the requirement, or null. */
function englishScore(tests: StudentProfile["tests"], type: EnglishTest): number | null {
  if (type === "ielts") return tests.ielts ?? null;
  if (type === "toefl_ibt_2026") return tests.toefl?.scale === "1-6" ? tests.toefl.score : null;
  if (type === "toefl_ibt_legacy") return tests.toefl?.scale === "0-120" ? tests.toefl.score : null;
  return tests.duolingo ?? null;
}

function englishLine(reqs: readonly TestRequirement[], tests: StudentProfile["tests"]): CheckLine | null {
  const english = reqs.filter((r): r is TestRequirement & { type: EnglishTest } => (ENGLISH as readonly string[]).includes(r.type) && NEEDED.has(r.policy));
  if (!english.length) return null;
  const policy: "required" | "recommended" = english.some((r) => r.policy === "required") ? "required" : "recommended";
  const base = { id: "english", section: "tests" as const, code: "english" as const, policy };
  // Any one accepted test is enough: the one the student has and passes first, then one with a minimum.
  const comparable = english.filter((r) => englishScore(tests, r.type) != null);
  if (comparable.length) {
    const r = comparable.find((x) => x.minimum != null && englishScore(tests, x.type)! >= x.minimum) ?? comparable.find((x) => x.minimum != null) ?? comparable[0];
    const have = englishScore(tests, r.type)!;
    const status = r.minimum == null ? "check" : have >= r.minimum ? "ready" : policy === "required" ? "fix" : "check";
    return { ...base, status, link: r.minimum == null ? universityLink("requirements") : { to: "profile" }, test: r.type, need: r.minimum, have, otherTest: false };
  }
  const r = english.find((x) => x.type === "ielts") ?? english.find((x) => x.minimum != null) ?? english[0];
  const otherTest = tests.ielts != null || tests.toefl != null || tests.duolingo != null;
  // A score on another test or scale may still be accepted: the student checks it on the official page.
  const status = otherTest || policy === "recommended" ? "check" : "fix";
  return { ...base, status, link: otherTest ? universityLink("requirements") : { to: "profile" }, test: r.type, need: r.minimum, have: null, otherTest };
}

function satLine(reqs: readonly TestRequirement[], tests: StudentProfile["tests"]): CheckLine | null {
  const r = reqs.find((x) => x.type === "sat_total");
  if (!r || r.policy === "not_used") return null;
  const policy = r.policy === "required" || r.policy === "recommended" ? r.policy : r.policy === "unknown" ? "unknown" : "optional";
  const have = tests.sat ?? null;
  const below = have != null && r.minimum != null && have < r.minimum;
  const status: LineStatus =
    policy === "optional" ? "ready"
      : policy === "unknown" ? (have == null ? "check" : "ready")
        : have == null || below ? (policy === "required" ? "fix" : "check") : "ready";
  return { id: "sat", section: "tests", status, link: policy === "unknown" ? universityLink("requirements") : { to: "profile" }, code: "sat", policy, need: r.minimum, have };
}

function testLines(input: ApplicationCheckInput): CheckLine[] {
  const lines = [englishLine(input.requirements, input.tests), satLine(input.requirements, input.tests)].filter((l): l is CheckLine => l != null);
  // No checked test rule at all is "Not confirmed", never "no tests needed" (spec 1.6 rule 2).
  return lines.length ? lines : [{ id: "tests", section: "tests", status: "check", link: universityLink("requirements"), code: "tests_none" }];
}

// ---- One story: code part ----

function conflictLine(c: StoryConflict, ref: EssayRef): CheckLine {
  const base = { id: `story:${c.kind}:${c.essayId}:${c.activityId}`, section: "story" as const, status: "fix" as const, link: essayLink(ref), essay: ref, quote: c.quote, activity: c.activity };
  if (c.kind === "years") return { ...base, code: "story_years", claimed: c.claimed, startYear: c.startYear };
  if (c.kind === "since") return { ...base, code: "story_since", claimedYear: c.claimedYear, startYear: c.startYear };
  return { ...base, code: "story_role", essayRole: c.essayRole, listRole: c.listRole };
}

function storyCodeLines(input: ApplicationCheckInput, written: readonly { essay: CheckEssay; ref: EssayRef }[], firstRow: EssayRef | null): CheckLine[] {
  if (!written.length) return [{ id: "story", section: "story", status: "check", link: firstRow ? essayLink(firstRow) : null, code: "story_no_essays" }];
  if (!input.activities.length) return [{ id: "story", section: "story", status: "check", link: { to: "activities" }, code: "activities_empty" }];
  const refs = new Map(written.map((w) => [w.essay.id, w.ref]));
  const conflicts = storyConflicts(written.map((w) => ({ id: w.essay.id, texts: w.essay.texts })), input.activities, input.today);
  if (!conflicts.length) return [{ id: "story", section: "story", status: "ready", link: null, code: "story_clear" }];
  return conflicts.map((c) => conflictLine(c, refs.get(c.essayId)!));
}

// ---- Deadline ----

function deadlineLine(input: ApplicationCheckInput): CheckLine {
  const u = input.university;
  const link = universityLink("deadlines");
  const next = nextDeadline(u, input.entryYear, input.today);
  if (!next) {
    const past = u.deadlines.filter((d) => d.kind === "application" && d.entry_year === input.entryYear).map((d) => d.date).sort();
    const last = past[past.length - 1];
    if (last) return { id: "deadline", section: "deadline", status: "check", link, code: "deadline_passed", date: last, entryYear: input.entryYear };
    return { id: "deadline", section: "deadline", status: "check", link, code: "deadline_unknown" };
  }
  const row = u.deadlines.find((d) => d.kind === "application" && d.entry_year === input.entryYear && d.date === next.date && d.round === next.round);
  // Close to the deadline, or a date from the last cycle: the student checks it (spec 2.6 Roadmap link: final 7 days).
  const status = next.daysLeft <= ROADMAP_DAYS_BEFORE_DEADLINE.essayFinal || !next.yearConfirmed ? "check" : "ready";
  return { id: "deadline", section: "deadline", status, link, code: "deadline", date: next.date, round: next.round, daysLeft: next.daysLeft, yearConfirmed: next.yearConfirmed, time: row?.time ?? null, timezone: row?.timezone ?? null };
}

// ---- The checklist ----

export function applicationCheck(input: ApplicationCheckInput): ApplicationCheck {
  const u = input.university;
  const [group] = buildEssayList({ universities: [{ ...u, reason: "saved" }], essays: input.essays, entryYear: input.entryYear, today: input.today });
  const rows = group?.rows ?? [];
  const byId = new Map(input.essays.map((e) => [e.id, e]));
  const refs = new Map(rows.map((r) => [r.key, refOf(r, rows)]));

  const written = rows.flatMap((row) => {
    const essay = row.essayId ? byId.get(row.essayId) : undefined;
    return hasText(essay) ? [{ row, essay, ref: refs.get(row.key)! }] : [];
  });
  const firstPart = rows.find((r) => r.requirement !== "own");

  const parts = [...essayPartLines(rows, refs), ...otherPartLines(u.parts, input.letterTasks)];
  const lines = [
    ...(parts.length ? parts : [{ id: "parts", section: "parts", status: "check", link: universityLink("what-to-send"), code: "parts_unknown" } satisfies CheckLine]),
    ...written.flatMap((w) => essayLines(w.row, w.essay, w.ref, input)),
    ...testLines(input),
    ...storyCodeLines(input, written, firstPart ? refs.get(firstPart.key)! : null),
    deadlineLine(input),
  ];
  return { lines, essays: Object.fromEntries(written.map((w) => [w.essay.id, w.ref])) };
}

/** How many lines are Ready, Fix and Check yourself. */
export function lineCounts(lines: readonly CheckLine[]): Record<LineStatus, number> {
  const out: Record<LineStatus, number> = { ready: 0, fix: 0, check: 0 };
  for (const l of lines) out[l.status] += 1;
  return out;
}
