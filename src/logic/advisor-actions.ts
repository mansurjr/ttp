// Changes the advisor may propose (tasks, profile, list). Pure code: facts in, a checked action or a reason out.
// The AI only proposes; code checks every change here, and the server runs the same checks again on Apply.
import { ADVISOR_ACTIONS } from "@/config/settings";
import { daysBetween } from "./reminders";

export type TaskPriority = "urgent" | "high" | "normal" | "low";
export type TaskStatus = "not_started" | "in_progress" | "done";

/** One saved roadmap task as code sees it. `deadline` = the linked university's next real application deadline (ISO date) or null. */
export interface TaskFacts {
  id: string; title: string; dueDate: string | null; priority: TaskPriority | null; status: TaskStatus;
  universityId: string | null; universityName: string | null; deadline: string | null;
}

/** What the model asks for in propose_task_changes (validated by code before it becomes an action). */
export interface TaskChangeRequest {
  taskId: string; op: "update" | "complete" | "reopen" | "delete";
  title?: string | null; dueDate?: string | null; priority?: TaskPriority | null;
}

export type ProfileField = "sat" | "ielts" | "toefl" | "duolingo" | "budget_amount" | "entry_year" | "add_country" | "remove_country";
export interface ProfileChangeRequest { field: ProfileField; value: string } // value as text: "1450", "7.5", "US"

export interface ProfileEffect {
  opened: { id: string; name: string }[]; closed: { id: string; name: string }[]; matchesBefore: number; matchesAfter: number;
}

export type AdvisorAction =
  | { kind: "task_update"; key: string; taskId: string; title: string;
      set: { title?: string; dueDate?: string | null; priority?: TaskPriority; status?: TaskStatus };
      before: { title: string; dueDate: string | null; priority: TaskPriority | null; status: TaskStatus } }
  | { kind: "task_delete"; key: string; taskId: string; title: string }
  | { kind: "profile_update"; key: string; field: ProfileField; value: number | string; fromLabel: string | null; toLabel: string;
      effect: ProfileEffect }
  | { kind: "list_add"; key: string; universityId: string; name: string }
  | { kind: "list_remove"; key: string; universityId: string; name: string };

type WithoutKey<T> = T extends unknown ? Omit<T, "key"> : never;
/** An action before its key is added. */
export type AdvisorActionDraft = WithoutKey<AdvisorAction>;

export type TaskChangeReason = "same" | "bad_date" | "past_date" | "after_deadline" | "bad_title" | "already_done" | "not_done";
export type TaskChangeResult = { ok: true; action: AdvisorAction } | { ok: false; reason: TaskChangeReason };
export type ListChangeResult = { ok: true; action: AdvisorAction } | { ok: false; reason: "already_saved" | "not_saved" };

/** A due date this close to today (or closer) makes the task urgent, unless the model asked for a priority. */
const URGENT_WITHIN_DAYS = 2;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True only for a real calendar date written YYYY-MM-DD ("2027-02-30" is false). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === value;
}

/** JSON with sorted keys, so the same change always gives the same key. */
function stableJson(value: Record<string, unknown>): string {
  return JSON.stringify(Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))));
}

/** Deterministic key for an action: the same proposal twice gives the same key (the UI dedupes cards by it). */
export function actionKey(action: AdvisorActionDraft): string {
  switch (action.kind) {
    case "task_update": return `task_update|${action.taskId}|${stableJson(action.set)}`;
    case "task_delete": return `task_delete|${action.taskId}`;
    case "profile_update": return `profile_update|${action.field}|${action.value}`;
    case "list_add": return `list_add|${action.universityId}`;
    case "list_remove": return `list_remove|${action.universityId}`;
  }
}

function withKey(draft: AdvisorActionDraft): AdvisorAction {
  return { ...draft, key: actionKey(draft) } as AdvisorAction;
}

function taskUpdate(task: TaskFacts, set: Extract<AdvisorAction, { kind: "task_update" }>["set"]): AdvisorAction {
  return withKey({
    kind: "task_update", taskId: task.id, title: task.title, set,
    before: { title: task.title, dueDate: task.dueDate, priority: task.priority, status: task.status },
  });
}

/**
 * Checks one proposed task change against the saved task.
 * update: `undefined` = unchanged for every field; `dueDate: null` clears the date; `priority: null` = unchanged.
 * A new due date must be a real date, not before `today`, and not after the university's deadline when there is one.
 * A new due date within 2 days of today also sets priority "urgent" when the model asked for no priority.
 */
export function validateTaskChange(task: TaskFacts, req: TaskChangeRequest, today: string): TaskChangeResult {
  if (req.op === "delete") return { ok: true, action: withKey({ kind: "task_delete", taskId: task.id, title: task.title }) };
  if (req.op === "complete") {
    if (task.status === "done") return { ok: false, reason: "already_done" };
    return { ok: true, action: taskUpdate(task, { status: "done" }) };
  }
  if (req.op === "reopen") {
    if (task.status !== "done") return { ok: false, reason: "not_done" };
    return { ok: true, action: taskUpdate(task, { status: "not_started" }) };
  }

  const set: Extract<AdvisorAction, { kind: "task_update" }>["set"] = {};
  if (typeof req.title === "string") {
    const title = req.title.trim();
    if (title.length < 1 || title.length > ADVISOR_ACTIONS.taskTitleMaxChars) return { ok: false, reason: "bad_title" };
    if (title !== task.title) set.title = title;
  }
  if (req.dueDate === null) {
    if (task.dueDate !== null) set.dueDate = null;
  } else if (req.dueDate !== undefined) {
    if (!isIsoDate(req.dueDate)) return { ok: false, reason: "bad_date" };
    if (req.dueDate < today) return { ok: false, reason: "past_date" };
    if (task.deadline && req.dueDate > task.deadline) return { ok: false, reason: "after_deadline" };
    if (req.dueDate !== task.dueDate) set.dueDate = req.dueDate;
  }
  if (req.priority) {
    if (req.priority !== task.priority) set.priority = req.priority;
  } else if (typeof set.dueDate === "string" && daysBetween(today, set.dueDate) <= URGENT_WITHIN_DAYS && task.priority !== "urgent") {
    set.priority = "urgent";
  }
  if (Object.keys(set).length === 0) return { ok: false, reason: "same" };
  return { ok: true, action: taskUpdate(task, set) };
}

/** Checks adding a university to, or removing it from, the student's saved list. */
export function validateListChange(op: "add" | "remove", universityId: string, name: string, savedIds: readonly string[]): ListChangeResult {
  const saved = savedIds.includes(universityId);
  if (op === "add") {
    if (saved) return { ok: false, reason: "already_saved" };
    return { ok: true, action: withKey({ kind: "list_add", universityId, name }) };
  }
  if (!saved) return { ok: false, reason: "not_saved" };
  return { ok: true, action: withKey({ kind: "list_remove", universityId, name }) };
}
