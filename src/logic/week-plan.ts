// "This week's plan": which open tasks come first (spec: code calculates, AI explains). Pure: tasks in, a short list out.
import { WEEK_PLAN } from "@/config/settings";
import { isIsoDate, type TaskFacts, type TaskPriority } from "./advisor-actions";
import { daysBetween } from "./reminders";

export interface WeekPlanItem {
  task: TaskFacts;
  reason: "overdue" | "due_this_week" | "urgent" | "next_up";
  daysLeft: number | null;
}

const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
const NO_PRIORITY = 4;

/** Overdue first, then due within WEEK_PLAN.days (today included), then the rest. */
function groupRank(daysLeft: number | null): number {
  if (daysLeft === null) return 2;
  if (daysLeft < 0) return 0;
  return daysLeft < WEEK_PLAN.days ? 1 : 2;
}

function reasonFor(daysLeft: number | null, priority: TaskPriority | null): WeekPlanItem["reason"] {
  if (daysLeft !== null && daysLeft < 0) return "overdue";
  if (daysLeft !== null && daysLeft < WEEK_PLAN.days) return "due_this_week";
  return priority === "urgent" ? "urgent" : "next_up";
}

/**
 * The open tasks to do first. Order: overdue, due this week, then priority (urgent > high > normal > low > none),
 * then earlier due date (no date last), then title. Takes WEEK_PLAN.size. A broken due date counts as no date.
 */
export function pickWeekPlan(tasks: readonly TaskFacts[], today: string): WeekPlanItem[] {
  const rows = tasks
    .filter((task) => task.status !== "done")
    .map((task) => {
      const due = isIsoDate(task.dueDate) ? task.dueDate : null;
      const daysLeft = due === null ? null : daysBetween(today, due);
      return { task, due, daysLeft, group: groupRank(daysLeft), priority: task.priority ? PRIORITY_RANK[task.priority] : NO_PRIORITY };
    });
  rows.sort((a, b) => {
    if (a.group !== b.group) return a.group - b.group;
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.due !== b.due) {
      if (a.due === null) return 1;
      if (b.due === null) return -1;
      return a.due < b.due ? -1 : 1;
    }
    return a.task.title.localeCompare(b.task.title);
  });
  return rows.slice(0, WEEK_PLAN.size).map((row) => ({ task: row.task, reason: reasonFor(row.daysLeft, row.task.priority), daysLeft: row.daysLeft }));
}
