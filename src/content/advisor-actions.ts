// Text for the changes the advisor proposes (Apply / Skip cards) and the "This week" plan.
// Short sentences for a student with IELTS 5.5 (spec 3.4). Nothing changes until the student taps Apply.
import type { ProfileChangeReason } from "@/logic/profile-change";
import type { ProfileField, TaskChangeReason, TaskPriority, TaskStatus } from "@/logic/advisor-actions";
import type { WeekPlanItem } from "@/logic/week-plan";

/** Every reason code a change can be refused for: by the logic checks, the list checks or the server. */
export type ActionReason =
  | TaskChangeReason
  | ProfileChangeReason
  | "already_saved"
  | "not_saved"
  | "not_found"
  | "rate_limited"
  | "unauthorized"
  | "invalid"
  | "error"
  // Codes from the server action (src/app/(app)/advisor/apply-action.ts).
  | "stale"
  | "failed"
  | "no_student"
  | "busy";

export const advisorActionsText = {
  listLabel: "Changes the advisor suggests",
  apply: "Apply",
  applying: "Applying…",
  skip: "Skip",
  skipped: "Skipped",
  applyAll: "Apply all",
  applyingAll: "Applying all…",
  done: "Done",
  tryAgain: "Try again",
  noDate: "No date",
  none: "Not set",
  arrow: "to",
  view: { roadmap: "Open roadmap", profile: "Open profile", matches: "See matches" },

  kind: {
    task_update: "Change task",
    task_complete: "Mark task as done",
    task_reopen: "Open task again",
    task_delete: "Delete task",
    profile_update: "Update profile",
    list_add: "Add to my list",
    list_remove: "Remove from my list",
  },

  taskField: { title: "Title", dueDate: "Due date", priority: "Priority", status: "Status" },
  priority: { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" } satisfies Record<TaskPriority, string>,
  status: { not_started: "Not started", in_progress: "In progress", done: "Done" } satisfies Record<TaskStatus, string>,

  profileField: {
    sat: "SAT score",
    ielts: "IELTS score",
    toefl: "TOEFL score",
    duolingo: "Duolingo score",
    budget_amount: "Yearly budget",
    entry_year: "Entry year",
    add_country: "Add a country",
    remove_country: "Remove a country",
  } satisfies Record<ProfileField, string>,

  effect: {
    opened: (n: number, names: string) => `${n} new ${n === 1 ? "match" : "matches"}: ${names}`,
    closed: (n: number, names: string) => `${n} ${n === 1 ? "match" : "matches"} lost: ${names}`,
    same: "Your matches stay the same.",
    count: (before: number, after: number) => `Matches: ${before} to ${after}`,
  },

  listChange: {
    add: (name: string) => `Save ${name} to your list.`,
    remove: (name: string) => `Remove ${name} from your list.`,
  },

  reason: {
    same: "Nothing would change.",
    bad_date: "This date is not a real date.",
    past_date: "This date is already in the past.",
    after_deadline: "This date is after the university deadline.",
    bad_title: "The task title is empty or too long.",
    already_done: "This task is already done.",
    not_done: "This task is not done yet.",
    bad_field: "This part of the profile cannot be changed here.",
    bad_number: "This is not a number.",
    out_of_range: "This number is outside the allowed range.",
    bad_step: "This score is not a possible score.",
    bad_country: "This is not a country code we know.",
    already_wanted: "This country is already on your list.",
    not_wanted: "This country is not on your list.",
    already_saved: "This university is already on your list.",
    not_saved: "This university is not on your list.",
    not_found: "We could not find this item. It may be deleted.",
    rate_limited: "Too many changes at once. Wait a minute and try again.",
    unauthorized: "Please sign in again.",
    invalid: "This change is not valid any more.",
    error: "Something went wrong. Nothing was changed.",
    stale: "This changed since the advisor looked. Ask again to get a fresh suggestion.",
    failed: "Something went wrong. Nothing was changed.",
    no_student: "Please sign in again.",
    busy: "Too many changes at once. Wait a minute and try again.",
  } satisfies Record<ActionReason, string>,

  week: {
    title: "This week",
    empty: "No open tasks. You are up to date.",
    open: "Open roadmap",
    reason: {
      overdue: "Overdue",
      due_this_week: "Due this week",
      urgent: "Urgent",
      next_up: "Next up",
    } satisfies Record<WeekPlanItem["reason"], string>,
    daysLeft: (n: number) => (n < 0 ? `${-n} ${n === -1 ? "day" : "days"} late` : n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : `${n} days left`),
    noDate: "No due date",
  },
} as const;

/** Plain text for any reason code; unknown codes get the general error line. */
export function actionReasonText(reason: string): string {
  const texts: Record<string, string> = advisorActionsText.reason;
  return texts[reason] ?? advisorActionsText.reason.error;
}
