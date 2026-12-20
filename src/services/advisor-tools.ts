// Loads everything the advisor tools need for the logged-in student (spec 6.3). Server only.
// The student comes from the session; the model never sends a student ID, so it cannot read another student.
import "server-only";
import type { AdvisorAnswerView, AdvisorCardView, AdvisorDeadlineView, AdvisorSourceView, AdvisorTaskView } from "@/components/advisor/types";
import type { AdvisorAnswer, SuggestedTask } from "@/ai/checks";
import { majorName, toAiProfile, type ActivityRow, type HonorRow, type ProfileRow, type ProfileRows, type TestRow } from "@/ai/profile";
import { SAVED_ADVISOR_EXAMPLE } from "@/ai/saved-example";
import { taskProposalKey } from "@/ai/task-dates";
import { buildToolContext, type ToolContext } from "@/ai/tool-context";
import { AI_LIMITS } from "@/config/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { DeadlineRow, SourceRow, UniversityRecord } from "@/logic/evaluate";
import { loadCheckedRecords, loadRates } from "./catalog";
import { getStudent, todayIso, type Student } from "./student";

const PROFILE_COLUMNS =
  "citizenship, residence_country, graduation_year, entry_year, gpa_value, gpa_scale, diploma_type, major, second_major, budget_amount, budget_currency, funding_need, wanted_countries, avoided_countries";

/**
 * The profile rows the AI may see. Name, email and school are never selected (spec 6.6, 7.5).
 * Every list has a fixed order, because the rows feed the report's profile hash (spec 6.6 "Save results").
 */
export async function loadProfileRows(profileId: string): Promise<ProfileRows | null> {
  const db = await createClient();
  const [profile, tests, activities, honors] = await Promise.all([
    db.from("profiles").select(PROFILE_COLUMNS).eq("id", profileId).maybeSingle<ProfileRow>(),
    db.from("test_scores").select("test_type, status, overall, score_scale").eq("profile_id", profileId).order("test_type").returns<TestRow[]>(),
    db.from("activities").select("name, category, role, description, hours_per_week, weeks_per_year").eq("profile_id", profileId).order("sort_order").order("name").returns<ActivityRow[]>(),
    db.from("honors").select("title, level, year").eq("profile_id", profileId).order("title").order("year").returns<HonorRow[]>(),
  ]);
  if (profile.error || !profile.data) return null;
  return { profile: profile.data, tests: tests.data ?? [], activities: activities.data ?? [], honors: honors.data ?? [] };
}

/** null = no student in this session. Accepts an already-loaded student to avoid a duplicate auth read. */
export async function loadAdvisorContext(knownStudent?: Student | null): Promise<{ student: Student; ctx: ToolContext } | null> {
  const student = knownStudent ?? (await getStudent());
  if (!student) return null;
  const [rows, records, { rates }] = await Promise.all([loadProfileRows(student.profileId), loadCheckedRecords(), loadRates()]);
  if (!rows) return null;
  const ctx = buildToolContext({ profile: toAiProfile(rows), student: student.input, records, rates, today: todayIso(student.timeZone) });
  return { student, ctx };
}

// ---- What the chat shows: drawn by the app from the database, never written by the AI (spec 6.2) ----

const DAY_MS = 86_400_000;
const daysBetween = (today: string, target: string) =>
  Math.round((Date.parse(`${target}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);

function toDeadlineView(d: DeadlineRow, today: string): AdvisorDeadlineView {
  return {
    date: d.date,
    daysLeft: daysBetween(today, d.date),
    round: d.round,
    yearConfirmed: d.year_confirmed,
    time: d.time ? d.time.slice(0, 5) : null,
    timezone: d.time ? d.timezone : null,
  };
}

function sourceLabel(src: SourceRow, fallback: string): string {
  if (src.page_title?.trim()) return src.page_title.trim().slice(0, 48);
  try {
    return new URL(src.url).hostname.replace(/^www\./, "");
  } catch {
    return fallback;
  }
}

function collectSources(record: UniversityRecord, deadlineIds: (string | null)[]): AdvisorSourceView[] {
  const seen = new Set<string>();
  const out: AdvisorSourceView[] = [];
  const push = (id: string | null, fallback: string) => {
    if (!id) return;
    const src = record.sources[id];
    if (!src?.url || seen.has(src.url)) return;
    seen.add(src.url);
    out.push({
      label: sourceLabel(src, fallback),
      url: src.url,
      academicYear: src.academic_year,
      checkedOn: src.checked_on,
      status: src.status,
    });
  };
  for (const id of deadlineIds) push(id, "Deadlines");
  for (const c of record.costs) push(c.source_id, "Costs");
  for (const s of record.scholarships) push(s.source_id, "Financial aid");
  for (const r of record.requirements) push(r.source_id, "Requirements");
  push(record.university.admit_rate_source_id, "Admissions");
  return out.slice(0, 4);
}

export function cardViews(ctx: ToolContext, ids: readonly string[]): AdvisorCardView[] {
  return ids.flatMap((id) => {
    const item = ctx.items.find((i) => i.record.university.id === id);
    if (!item) return [];
    const { record, card } = item;
    const u = record.university;
    const appRow = card.nextDeadline
      ? record.deadlines.find((d) => d.kind === "application" && d.date === card.nextDeadline!.date && d.round === card.nextDeadline!.round)
      : null;
    const openAid = record.deadlines
      .filter((d) => d.kind === "aid" && d.entry_year === ctx.student.entryYear && d.date >= ctx.today)
      .sort((a, b) => a.date.localeCompare(b.date));
    const aidRow = (card.nextDeadline ? openAid.find((d) => d.round === card.nextDeadline!.round) : null) ?? openAid[0] ?? null;

    return [{
      id: u.id,
      slug: u.slug,
      name: u.name,
      logo: u.logo_url?.startsWith("https://") ? u.logo_url : null,
      country: u.country,
      city: u.city,
      list: card.list,
      level: card.level.level,
      lowData: card.level.lowData,
      matchScore: card.match.shown,
      yearlyCost: card.xray.yearlyCost,
      gapToday: card.xray.gapToday,
      gapIfFunded: card.xray.gapIfFunded,
      costsComplete: card.xray.costsComplete,
      tuitionWaived: card.xray.tuitionWaived,
      nextDeadline: appRow
        ? toDeadlineView(appRow, ctx.today)
        : card.nextDeadline
          ? { date: card.nextDeadline.date, daysLeft: card.nextDeadline.daysLeft, round: card.nextDeadline.round, yearConfirmed: card.nextDeadline.yearConfirmed }
          : null,
      aidDeadline: aidRow ? toDeadlineView(aidRow, ctx.today) : null,
      sources: collectSources(record, [appRow?.source_id ?? card.nextDeadline?.sourceId ?? null, aidRow?.source_id ?? null]),
      alternativeMajor: card.programMatch.isAlternative
        ? { requested: majorName(card.programMatch.requestedMajor), shown: card.programMatch.programName }
        : null,
    }];
  });
}

export function taskViews(ctx: ToolContext, tasks: readonly SuggestedTask[]): AdvisorTaskView[] {
  return tasks.map((task) => ({
    proposalKey: taskProposalKey(task.university_id, task.title),
    decision: "open",
    title: task.title,
    description: task.description,
    universityId: task.university_id,
    universityName: ctx.items.find((i) => i.record.university.id === task.university_id)?.record.university.name ?? null,
    dueDate: task.due_date,
    // Code dates a passed day "today" and marks it Urgent (spec F10).
    urgent: task.due_date != null && task.due_date <= ctx.today,
  }));
}

// ---- Daily limit (spec 6.6: 20 AI questions per student per day) ----
// ai_usage is server-only (migration 0005): students can read their row but never change it, so the admin
// client writes it, keyed by the profile ID from the session. Each change is a compare-and-set: the update only
// lands if the number is still the one we read, so parallel requests cannot lose a count or pass the limit.

const CHANGE_ATTEMPTS = 8;
const CHANGE_WAIT_MS = 40;
type UsageColumn = "questions" | "tokens";

/**
 * Sets one number in today's row to change(current), or stops when change returns null.
 * Returns the new value, "refused", or "unavailable" when the row cannot be read or stays busy.
 */
async function changeUsage(profileId: string, column: UsageColumn, change: (current: number) => number | null): Promise<number | "refused" | "unavailable"> {
  const admin = createAdminClient();
  const date = todayIso();
  for (let attempt = 0; attempt < CHANGE_ATTEMPTS; attempt++) {
    // Next.js memoizes identical GET fetches during a Server Component render (My Profile). A fresh signal opts
    // this read out, so every attempt reads the number as it is now, not as it was at the first read.
    const read = await admin.from("ai_usage").select(column).eq("profile_id", profileId).eq("date", date).abortSignal(new AbortController().signal).maybeSingle<Record<UsageColumn, number>>();
    if (read.error) return "unavailable";
    if (!read.data) {
      // First AI job today: create the row once. A parallel request may create it first, which is fine.
      const created = await admin.from("ai_usage").upsert({ profile_id: profileId, date, questions: 0, tokens: 0 }, { onConflict: "profile_id,date", ignoreDuplicates: true });
      if (created.error) return "unavailable";
      continue;
    }
    const current = read.data[column];
    const next = change(current);
    if (next == null) return "refused";
    const saved = await admin.from("ai_usage").update({ [column]: next }).eq("profile_id", profileId).eq("date", date).eq(column, current).select(column);
    if (saved.error) return "unavailable";
    if (saved.data?.length === 1) return next;
    // Another request changed the number between our read and our write: wait a moment (random, so parallel
    // requests spread out) and read it again.
    await new Promise((resolve) => setTimeout(resolve, Math.random() * CHANGE_WAIT_MS * (attempt + 1)));
  }
  return "unavailable";
}

export type UsageClaim = { allowed: true; used: number } | { allowed: false; reason: "limit" | "unavailable" };

/** Counts one AI job for today, or refuses when the limit is reached. Fails closed if the count cannot be changed. */
export async function claimAiUse(profileId: string): Promise<UsageClaim> {
  const result = await changeUsage(profileId, "questions", (used) => (used >= AI_LIMITS.questionsPerDay ? null : used + 1));
  if (result === "refused") return { allowed: false, reason: "limit" };
  if (result === "unavailable") return { allowed: false, reason: "unavailable" };
  return { allowed: true, used: result };
}

/**
 * Gives back a claimed question when the AI returned nothing (an outage, a timeout before any answer), so a
 * student is not locked out for the day by our provider's errors. Best effort.
 */
export async function releaseAiUse(profileId: string): Promise<void> {
  try {
    await changeUsage(profileId, "questions", (used) => (used > 0 ? used - 1 : null));
  } catch {
    // The count stays one higher: safe for a cost guard.
  }
}

/** Adds the tokens of a finished AI job to today's row. Best effort: never breaks an answer. */
export async function addAiTokens(profileId: string, tokens: number): Promise<void> {
  if (!tokens) return;
  try {
    await changeUsage(profileId, "tokens", (current) => current + tokens);
  } catch {
    // The count of questions is what limits use; tokens are only for the team's cost view.
  }
}

// ---- Saved example (spec 6.7) ----

/** The hand-written demo answer, with cards drawn from the database for this student. Demo student only. */
export function savedExampleView(ctx: ToolContext): AdvisorAnswerView {
  const ids = SAVED_ADVISOR_EXAMPLE.universitySlugs.flatMap((slug) => ctx.items.find((i) => i.record.university.slug === slug)?.record.university.id ?? []);
  return {
    message: SAVED_ADVISOR_EXAMPLE.message,
    warnings: [...SAVED_ADVISOR_EXAMPLE.warnings],
    followUps: [...SAVED_ADVISOR_EXAMPLE.followUps],
    tasks: [],
    cards: cardViews(ctx, ids),
    savedExample: true,
  };
}

/** A checked live answer as the chat shows it. Cards and tasks are drawn by the app, not written by the AI. */
export function answerView(ctx: ToolContext, answer: AdvisorAnswer, messageRemoved: boolean): AdvisorAnswerView {
  return {
    message: messageRemoved || !answer.message ? null : answer.message,
    warnings: answer.warnings,
    followUps: answer.follow_up_questions,
    tasks: taskViews(ctx, answer.suggested_tasks),
    cards: cardViews(ctx, answer.university_ids),
    savedExample: false,
  };
}
