// Facts the advisor reads (tasks, saved list) and the one place an advisor change is written. Server only.
// Every Apply is checked again here on fresh rows of this profile (RLS + profile_id), never on the browser copy.
import "server-only";
import { ADVISOR_ACTIONS } from "@/config/settings";
import { createClient } from "@/lib/supabase/server";
import {
  actionKey, validateListChange, validateTaskChange,
  type AdvisorAction, type TaskChangeReason, type TaskChangeRequest, type TaskFacts, type TaskPriority, type TaskStatus,
} from "@/logic/advisor-actions";
import { parseProfileChange, type ProfileChangeReason } from "@/logic/profile-change";
import type { StudentInput } from "@/logic/evaluate";
import { evaluateAll, type EvaluatedUniversity, type Student } from "./student";

export type ApplyActionReason =
  | "not_found" | "stale" | "failed" | "already_saved" | "not_saved" | TaskChangeReason | ProfileChangeReason;
export type ApplyActionResult = { ok: true } | { ok: false; reason: ApplyActionReason };

type Db = Awaited<ReturnType<typeof createClient>>;

interface TaskRow { id: string; university_id: string | null; title: string; due_date: string | null; priority: string | null; status: string }

const TASK_COLUMNS = "id, university_id, title, due_date, priority, status";
const STATUSES: ReadonlySet<string> = new Set(["not_started", "in_progress", "done"]);
const PRIORITIES: ReadonlySet<string> = new Set(["urgent", "high", "normal", "low"]);

/** Scales as toStudent() reads them back (src/services/student.ts), so a saved score counts at once. */
const SCORE_SCALE = { sat: "400-1600", ielts: "0-9", toefl: "0-120", duolingo: "10-160" } as const;

const fail = (reason: ApplyActionReason): ApplyActionResult => ({ ok: false, reason });

function toFacts(row: TaskRow, uni: { name: string; deadline: string | null } | undefined): TaskFacts {
  return {
    id: row.id,
    title: row.title,
    dueDate: row.due_date,
    priority: row.priority && PRIORITIES.has(row.priority) ? (row.priority as TaskPriority) : null,
    status: STATUSES.has(row.status) ? (row.status as TaskStatus) : "not_started",
    universityId: row.university_id,
    universityName: uni?.name ?? null,
    deadline: uni?.deadline ?? null,
  };
}

/** Name and next application deadline (from the matching code) for each university id. */
async function universityFacts(
  db: Db, student: Student, ids: readonly string[], evaluated?: readonly EvaluatedUniversity[],
): Promise<Map<string, { name: string; deadline: string | null }>> {
  const out = new Map<string, { name: string; deadline: string | null }>();
  if (!ids.length) return out;
  const items = evaluated ?? (await evaluateAll(student.input, student.timeZone)).items;
  for (const { record, card } of items) {
    if (ids.includes(record.university.id)) out.set(record.university.id, { name: record.university.name, deadline: card.nextDeadline?.date ?? null });
  }
  const missing = ids.filter((id) => !out.has(id));
  if (missing.length) {
    // Not a checked university: the name is known, the deadline is not.
    const { data } = await db.from("universities").select("id, name").in("id", missing).returns<{ id: string; name: string }[]>();
    for (const u of data ?? []) out.set(u.id, { name: u.name, deadline: null });
  }
  return out;
}

/**
 * The student's saved tasks as code sees them: open tasks first, by due date then title, at most maxTasksRead.
 * Pass `evaluated` when the caller already ran evaluateAll, so the catalog is not read twice.
 */
export async function loadTaskFacts(student: Student, evaluated?: readonly EvaluatedUniversity[]): Promise<TaskFacts[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("tasks")
    .select(TASK_COLUMNS)
    .eq("profile_id", student.profileId)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("title", { ascending: true })
    .returns<TaskRow[]>();
  if (error) {
    console.error("[advisor-actions] could not read tasks:", error.code ?? "unknown");
    return [];
  }
  const rows = [...(data ?? [])]
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done"))
    .slice(0, ADVISOR_ACTIONS.maxTasksRead);
  const ids = [...new Set(rows.map((r) => r.university_id).filter((id): id is string => Boolean(id)))];
  const unis = await universityFacts(db, student, ids, evaluated);
  return rows.map((row) => toFacts(row, row.university_id ? unis.get(row.university_id) : undefined));
}

/** University ids in the student's saved list (saved_universities). */
export async function loadSavedIds(student: Student): Promise<string[]> {
  const db = await createClient();
  const { data, error } = await db
    .from("saved_universities")
    .select("university_id")
    .eq("profile_id", student.profileId)
    .returns<{ university_id: string }[]>();
  if (error) console.error("[advisor-actions] could not read the saved list:", error.code ?? "unknown");
  return (data ?? []).map((r) => r.university_id);
}

/** The request that produced this set: complete, reopen, or a field update. */
function requestFromSet(taskId: string, set: Extract<AdvisorAction, { kind: "task_update" }>["set"]): TaskChangeRequest {
  if (set.status === "done") return { taskId, op: "complete" };
  if (set.status === "not_started") return { taskId, op: "reopen" };
  return {
    taskId, op: "update",
    title: set.title,
    dueDate: "dueDate" in set ? set.dueDate : undefined,
    priority: set.priority ?? null,
  };
}

async function loadOneTask(db: Db, student: Student, taskId: string): Promise<TaskRow | null> {
  const { data } = await db.from("tasks").select(TASK_COLUMNS).eq("id", taskId).eq("profile_id", student.profileId).maybeSingle<TaskRow>();
  return data ?? null;
}

async function applyTaskUpdate(db: Db, student: Student, action: Extract<AdvisorAction, { kind: "task_update" }>, today: string): Promise<ApplyActionResult> {
  const row = await loadOneTask(db, student, action.taskId);
  if (!row) return fail("not_found");
  // The deadline only matters when a new date is set; skip the catalog read otherwise.
  const needsDeadline = Boolean(row.university_id) && typeof action.set.dueDate === "string";
  const unis = needsDeadline ? await universityFacts(db, student, [row.university_id!]) : new Map();
  const task = toFacts(row, row.university_id ? unis.get(row.university_id) : undefined);

  // The student approved "before -> after". If the task changed since, that card no longer tells the truth.
  const b = action.before;
  if (b.title !== task.title || b.dueDate !== task.dueDate || b.priority !== task.priority || b.status !== task.status) return fail("stale");

  const checked = validateTaskChange(task, requestFromSet(task.id, action.set), today);
  if (!checked.ok) return fail(checked.reason);
  if (checked.action.kind !== "task_update") return fail("failed");
  // Write only what code produced, and only when it is the change the student saw.
  if (checked.action.key !== actionKey(action)) return fail("stale");

  const set = checked.action.set;
  const patch: Record<string, unknown> = {};
  if (set.title !== undefined) patch.title = set.title;
  if (set.dueDate !== undefined) patch.due_date = set.dueDate;
  if (set.priority !== undefined) patch.priority = set.priority;
  if (set.status !== undefined) {
    patch.status = set.status;
    patch.completed_at = set.status === "done" ? new Date().toISOString() : null;
  }
  const { data, error } = await db.from("tasks").update(patch).eq("id", task.id).eq("profile_id", student.profileId).select("id").maybeSingle<{ id: string }>();
  if (error || !data) {
    console.error("[advisor-actions] task update failed:", error?.code ?? "unknown");
    return fail("failed");
  }
  return { ok: true };
}

async function applyTaskDelete(db: Db, student: Student, taskId: string): Promise<ApplyActionResult> {
  const { data, error } = await db.from("tasks").delete().eq("id", taskId).eq("profile_id", student.profileId).select("id").maybeSingle<{ id: string }>();
  if (error) {
    console.error("[advisor-actions] task delete failed:", error.code ?? "unknown");
    return fail("failed");
  }
  return data ? { ok: true } : fail("not_found");
}

/** Saves one taken score: updates the row of that test, or adds it. Old section scores no longer fit the new total. */
async function saveScore(db: Db, profileId: string, test: keyof typeof SCORE_SCALE, overall: number): Promise<boolean> {
  const row = { status: "taken", overall, score_scale: SCORE_SCALE[test], section_scores: null, test_date: null };
  const { data: existing } = await db.from("test_scores").select("id").eq("profile_id", profileId).eq("test_type", test).returns<{ id: string }[]>();
  const ids = (existing ?? []).map((r) => r.id);
  const { error } = ids.length
    ? await db.from("test_scores").update(row).eq("profile_id", profileId).in("id", ids)
    : await db.from("test_scores").insert({ profile_id: profileId, test_type: test, ...row });
  if (error) console.error("[advisor-actions] score save failed:", error.code ?? "unknown");
  return !error;
}

async function saveProfile(db: Db, profileId: string, patch: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await db
    .from("profiles")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", profileId)
    .select("id")
    .maybeSingle<{ id: string }>();
  if (error || !data) console.error("[advisor-actions] profile save failed:", error?.code ?? "unknown");
  return !error && Boolean(data);
}

async function applyProfileUpdate(db: Db, student: Student, action: Extract<AdvisorAction, { kind: "profile_update" }>, today: string): Promise<ApplyActionResult> {
  // student.input is fresh from getStudent() in this request, so the range and "same" checks see saved data.
  const parsed = parseProfileChange({ field: action.field, value: String(action.value) }, student.input, today);
  if (!parsed.ok) return fail(parsed.reason);
  if (String(parsed.value) !== String(action.value) || parsed.fromLabel !== action.fromLabel) return fail("stale");

  const next: StudentInput = parsed.next;
  let saved: boolean;
  switch (action.field) {
    case "sat": case "ielts": case "toefl": case "duolingo":
      saved = await saveScore(db, student.profileId, action.field, Number(parsed.value));
      break;
    case "budget_amount":
      // Same currency as now; an empty budget gets the currency the screens already assumed.
      saved = await saveProfile(db, student.profileId, { budget_amount: next.budget.amount, budget_currency: next.budget.currency });
      break;
    case "entry_year":
      saved = await saveProfile(db, student.profileId, { entry_year: next.entryYear });
      break;
    case "add_country": case "remove_country":
      saved = await saveProfile(db, student.profileId, { wanted_countries: next.wantedCountries, avoided_countries: next.avoidedCountries });
      break;
  }
  return saved ? { ok: true } : fail("failed");
}

async function applyListChange(db: Db, student: Student, op: "add" | "remove", universityId: string): Promise<ApplyActionResult> {
  // The name comes from the catalog, not from the browser.
  const { data: uni } = await db.from("universities").select("id, name").eq("id", universityId).maybeSingle<{ id: string; name: string }>();
  if (!uni) return fail("not_found");
  const checked = validateListChange(op, uni.id, uni.name, await loadSavedIds(student));
  if (!checked.ok) return fail(checked.reason);

  if (op === "add") {
    const { error } = await db.from("saved_universities").insert({ profile_id: student.profileId, university_id: uni.id });
    // 23505 = a second tap already saved it.
    if (error?.code === "23505") return fail("already_saved");
    if (error) {
      console.error("[advisor-actions] list add failed:", error.code ?? "unknown");
      return fail("failed");
    }
    return { ok: true };
  }
  const { data, error } = await db.from("saved_universities").delete().eq("profile_id", student.profileId).eq("university_id", uni.id).select("university_id").returns<{ university_id: string }[]>();
  if (error) {
    console.error("[advisor-actions] list remove failed:", error.code ?? "unknown");
    return fail("failed");
  }
  return data?.length ? { ok: true } : fail("not_saved");
}

/** Re-checks one approved action on this student's fresh data and writes it. `today` = the student's calendar date. */
export async function applyAdvisorAction(student: Student, action: AdvisorAction, today: string): Promise<ApplyActionResult> {
  const db = await createClient();
  switch (action.kind) {
    case "task_update": return applyTaskUpdate(db, student, action, today);
    case "task_delete": return applyTaskDelete(db, student, action.taskId);
    case "profile_update": return applyProfileUpdate(db, student, action, today);
    case "list_add": return applyListChange(db, student, "add", action.universityId);
    case "list_remove": return applyListChange(db, student, "remove", action.universityId);
  }
}
