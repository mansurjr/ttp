// Strict shape of an AdvisorAction sent back from the browser on Apply. Pure Zod, no database.
// The browser copy is never trusted: this only checks the shape; the service re-runs every rule on fresh data.
import { z } from "zod";
import { ADVISOR_ACTIONS } from "@/config/settings";
import type { AdvisorAction } from "./advisor-actions";

const Id = z.uuid();
const Key = z.string().min(1).max(600);
const Name = z.string().min(1).max(300);
// Saved titles may predate the advisor limit, so the "before" title gets a little more room.
const SavedTitle = z.string().min(1).max(500);
const NewTitle = z.string().trim().min(1).max(ADVISOR_ACTIONS.taskTitleMaxChars);
const Priority = z.enum(["urgent", "high", "normal", "low"]);
const Status = z.enum(["not_started", "in_progress", "done"]);
const DueDate = z.iso.date().nullable();
const Label = z.string().max(1000);
const Count = z.number().int().min(0).max(100_000);
const Named = z.strictObject({ id: Id, name: Name });

const TaskUpdate = z.strictObject({
  kind: z.literal("task_update"),
  key: Key,
  taskId: Id,
  title: SavedTitle,
  // Advisor proposals only ever set status to done (complete) or not_started (reopen), and never with other fields.
  set: z
    .strictObject({ title: NewTitle.optional(), dueDate: DueDate.optional(), priority: Priority.optional(), status: z.enum(["not_started", "done"]).optional() })
    .refine((s) => Object.keys(s).length > 0, "empty")
    .refine((s) => s.status === undefined || Object.keys(s).length === 1, "status_alone"),
  before: z.strictObject({ title: SavedTitle, dueDate: DueDate, priority: Priority.nullable(), status: Status }),
});

const TaskDelete = z.strictObject({ kind: z.literal("task_delete"), key: Key, taskId: Id, title: SavedTitle });

const ProfileUpdate = z.strictObject({
  kind: z.literal("profile_update"),
  key: Key,
  field: z.enum(["sat", "ielts", "toefl", "duolingo", "budget_amount", "entry_year", "add_country", "remove_country"]),
  value: z.union([z.number().finite().min(0).max(Number.MAX_SAFE_INTEGER), z.string().min(1).max(20)]),
  fromLabel: Label.nullable(),
  toLabel: Label,
  effect: z.strictObject({ opened: z.array(Named).max(8), closed: z.array(Named).max(8), matchesBefore: Count, matchesAfter: Count }),
});

const ListAdd = z.strictObject({ kind: z.literal("list_add"), key: Key, universityId: Id, name: Name });
const ListRemove = z.strictObject({ kind: z.literal("list_remove"), key: Key, universityId: Id, name: Name });

export const AdvisorActionSchema = z.discriminatedUnion("kind", [TaskUpdate, TaskDelete, ProfileUpdate, ListAdd, ListRemove]);

/** The checked action, or null when the input is not exactly an AdvisorAction. */
export function parseAdvisorAction(input: unknown): AdvisorAction | null {
  const parsed = AdvisorActionSchema.safeParse(input);
  return parsed.success ? (parsed.data as AdvisorAction) : null;
}
