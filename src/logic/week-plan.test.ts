import { describe, expect, it } from "vitest";
import { WEEK_PLAN } from "@/config/settings";
import type { TaskFacts } from "./advisor-actions";
import { pickWeekPlan } from "./week-plan";

const TODAY = "2026-12-20";
let n = 0;
const task = (t: Partial<TaskFacts>): TaskFacts => ({
  id: `t-${++n}`, title: "Task", dueDate: null, priority: null, status: "not_started",
  universityId: null, universityName: null, deadline: null, ...t,
});
const titles = (tasks: TaskFacts[]) => pickWeekPlan(tasks, TODAY).map((i) => i.task.title);

describe("pickWeekPlan", () => {
  it("puts overdue first, then due this week, then by priority", () => {
    const tasks = [
      task({ title: "urgent later", priority: "urgent", dueDate: "2027-02-01" }),
      task({ title: "this week", priority: "low", dueDate: "2026-12-24" }),
      task({ title: "overdue", priority: "low", dueDate: "2026-12-18" }),
    ];
    expect(pickWeekPlan(tasks, TODAY).map((i) => [i.task.title, i.reason, i.daysLeft])).toEqual([
      ["overdue", "overdue", -2], ["this week", "due_this_week", 4], ["urgent later", "urgent", 43],
    ]);
  });

  it("counts today as this week and today + WEEK_PLAN.days as later", () => {
    const plan = pickWeekPlan([task({ title: "a", dueDate: TODAY }), task({ title: "b", dueDate: "2026-12-27" })], TODAY);
    expect(plan.map((i) => [i.reason, i.daysLeft])).toEqual([["due_this_week", 0], ["next_up", WEEK_PLAN.days]]);
  });

  it("orders by priority urgent > high > normal > low > none", () => {
    expect(titles([
      task({ title: "none" }), task({ title: "low", priority: "low" }), task({ title: "normal", priority: "normal" }),
      task({ title: "high", priority: "high" }), task({ title: "urgent", priority: "urgent" }),
    ])).toEqual(["urgent", "high", "normal"]);
    expect(titles([task({ title: "none" }), task({ title: "low", priority: "low" })])).toEqual(["low", "none"]);
  });

  it("then earlier due date, no date last, then title", () => {
    expect(titles([
      task({ title: "no date", priority: "high" }),
      task({ title: "b later", priority: "high", dueDate: "2027-03-01" }),
      task({ title: "a later", priority: "high", dueDate: "2027-03-01" }),
      task({ title: "sooner", priority: "high", dueDate: "2027-02-01" }),
    ])).toEqual(["sooner", "a later", "b later"]);
    expect(titles([task({ title: "no date", priority: "high" }), task({ title: "dated", priority: "high", dueDate: "2027-03-01" })]))
      .toEqual(["dated", "no date"]);
  });

  it("skips done tasks and takes WEEK_PLAN.size", () => {
    const tasks = [
      task({ title: "done", status: "done", dueDate: "2026-12-01" }),
      ...["a", "b", "c", "d", "e"].map((title) => task({ title, status: "in_progress" })),
    ];
    const plan = pickWeekPlan(tasks, TODAY);
    expect(plan).toHaveLength(WEEK_PLAN.size);
    expect(plan.every((i) => i.task.status !== "done")).toBe(true);
  });

  it("gives null daysLeft without a date (or a broken one) and returns [] when nothing is open", () => {
    expect(pickWeekPlan([task({ title: "x", dueDate: "2027-02-30" })], TODAY)[0]).toMatchObject({ reason: "next_up", daysLeft: null });
    expect(pickWeekPlan([task({ status: "done" })], TODAY)).toEqual([]);
  });
});
