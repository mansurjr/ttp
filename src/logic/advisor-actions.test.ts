import { describe, expect, it } from "vitest";
import { ADVISOR_ACTIONS } from "@/config/settings";
import { actionKey, isIsoDate, validateListChange, validateTaskChange, type TaskFacts } from "./advisor-actions";

const TODAY = "2026-12-20";
const task = (t: Partial<TaskFacts> = {}): TaskFacts => ({
  id: "t-1", title: "Write the essay", dueDate: "2027-01-10", priority: "normal", status: "not_started",
  universityId: "u-1", universityName: "NYU Abu Dhabi", deadline: "2027-01-15", ...t,
});
const setOf = (r: ReturnType<typeof validateTaskChange>) => (r.ok && r.action.kind === "task_update" ? r.action.set : r);

describe("isIsoDate", () => {
  it("accepts only real YYYY-MM-DD dates", () => {
    expect(isIsoDate("2027-02-28")).toBe(true);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(isIsoDate("2027-02-29")).toBe(false);
    expect(isIsoDate("2027-2-1")).toBe(false);
    expect(isIsoDate("10/01/2027")).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
});

describe("validateTaskChange: update", () => {
  it("moves the due date and keeps the before values", () => {
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update", dueDate: "2027-01-12" }, TODAY)).toEqual({
      ok: true,
      action: {
        kind: "task_update", key: "task_update|t-1|{\"dueDate\":\"2027-01-12\"}", taskId: "t-1", title: "Write the essay",
        set: { dueDate: "2027-01-12" },
        before: { title: "Write the essay", dueDate: "2027-01-10", priority: "normal", status: "not_started" },
      },
    });
  });

  it("accepts today and the deadline day itself", () => {
    expect(validateTaskChange(task({ priority: "urgent" }), { taskId: "t-1", op: "update", dueDate: TODAY }, TODAY).ok).toBe(true);
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update", dueDate: "2027-01-15" }, TODAY).ok).toBe(true);
  });

  it("rejects a bad format, a past date and a date after the deadline", () => {
    const up = (dueDate: string) => validateTaskChange(task(), { taskId: "t-1", op: "update", dueDate }, TODAY);
    expect(up("2027-13-01")).toEqual({ ok: false, reason: "bad_date" });
    expect(up("next friday")).toEqual({ ok: false, reason: "bad_date" });
    expect(up("2026-12-19")).toEqual({ ok: false, reason: "past_date" });
    expect(up("2027-01-16")).toEqual({ ok: false, reason: "after_deadline" });
  });

  it("allows any future date when the task has no deadline", () => {
    expect(validateTaskChange(task({ deadline: null }), { taskId: "t-1", op: "update", dueDate: "2027-06-01" }, TODAY).ok).toBe(true);
  });

  it("clears the date with null and treats undefined as unchanged", () => {
    expect(setOf(validateTaskChange(task(), { taskId: "t-1", op: "update", dueDate: null }, TODAY))).toEqual({ dueDate: null });
    expect(validateTaskChange(task({ dueDate: null }), { taskId: "t-1", op: "update", dueDate: null }, TODAY)).toEqual({ ok: false, reason: "same" });
  });

  it("trims the title and checks its length", () => {
    expect(setOf(validateTaskChange(task(), { taskId: "t-1", op: "update", title: "  Finish the essay  " }, TODAY))).toEqual({ title: "Finish the essay" });
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update", title: "   " }, TODAY)).toEqual({ ok: false, reason: "bad_title" });
    const long = "a".repeat(ADVISOR_ACTIONS.taskTitleMaxChars + 1);
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update", title: long }, TODAY)).toEqual({ ok: false, reason: "bad_title" });
    const max = "a".repeat(ADVISOR_ACTIONS.taskTitleMaxChars);
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update", title: max }, TODAY).ok).toBe(true);
  });

  it("says same when nothing changes", () => {
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update" }, TODAY)).toEqual({ ok: false, reason: "same" });
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update", title: "Write the essay", dueDate: "2027-01-10", priority: "normal" }, TODAY))
      .toEqual({ ok: false, reason: "same" });
  });

  it("sets urgent for a due date within 2 days when no priority was asked", () => {
    expect(setOf(validateTaskChange(task(), { taskId: "t-1", op: "update", dueDate: "2026-12-22" }, TODAY))).toEqual({ dueDate: "2026-12-22", priority: "urgent" });
    expect(setOf(validateTaskChange(task(), { taskId: "t-1", op: "update", dueDate: "2026-12-23" }, TODAY))).toEqual({ dueDate: "2026-12-23" });
    expect(setOf(validateTaskChange(task(), { taskId: "t-1", op: "update", dueDate: "2026-12-21", priority: "low" }, TODAY)))
      .toEqual({ dueDate: "2026-12-21", priority: "low" });
  });

  it("changes the priority alone; null priority means unchanged", () => {
    expect(setOf(validateTaskChange(task(), { taskId: "t-1", op: "update", priority: "high" }, TODAY))).toEqual({ priority: "high" });
    expect(validateTaskChange(task(), { taskId: "t-1", op: "update", priority: null }, TODAY)).toEqual({ ok: false, reason: "same" });
  });
});

describe("validateTaskChange: complete, reopen, delete", () => {
  it("completes an open task, refuses a done one", () => {
    expect(setOf(validateTaskChange(task({ status: "in_progress" }), { taskId: "t-1", op: "complete" }, TODAY))).toEqual({ status: "done" });
    expect(validateTaskChange(task({ status: "done" }), { taskId: "t-1", op: "complete" }, TODAY)).toEqual({ ok: false, reason: "already_done" });
  });

  it("reopens a done task, refuses an open one", () => {
    expect(setOf(validateTaskChange(task({ status: "done" }), { taskId: "t-1", op: "reopen" }, TODAY))).toEqual({ status: "not_started" });
    expect(validateTaskChange(task(), { taskId: "t-1", op: "reopen" }, TODAY)).toEqual({ ok: false, reason: "not_done" });
  });

  it("turns delete into a task_delete action", () => {
    expect(validateTaskChange(task(), { taskId: "t-1", op: "delete" }, TODAY))
      .toEqual({ ok: true, action: { kind: "task_delete", key: "task_delete|t-1", taskId: "t-1", title: "Write the essay" } });
  });
});

describe("validateListChange", () => {
  it("adds an unsaved university and removes a saved one", () => {
    expect(validateListChange("add", "u-2", "KAIST", ["u-1"]))
      .toEqual({ ok: true, action: { kind: "list_add", key: "list_add|u-2", universityId: "u-2", name: "KAIST" } });
    expect(validateListChange("remove", "u-1", "NYU Abu Dhabi", ["u-1"]))
      .toEqual({ ok: true, action: { kind: "list_remove", key: "list_remove|u-1", universityId: "u-1", name: "NYU Abu Dhabi" } });
  });

  it("refuses adding a saved one and removing an unsaved one", () => {
    expect(validateListChange("add", "u-1", "NYU Abu Dhabi", ["u-1"])).toEqual({ ok: false, reason: "already_saved" });
    expect(validateListChange("remove", "u-2", "KAIST", ["u-1"])).toEqual({ ok: false, reason: "not_saved" });
  });
});

describe("actionKey", () => {
  it("is the same for the same change, whatever the key order", () => {
    const base = { kind: "task_update" as const, taskId: "t-1", title: "x", before: { title: "x", dueDate: null, priority: null, status: "not_started" as const } };
    expect(actionKey({ ...base, set: { priority: "high", dueDate: "2027-01-01" } })).toBe(actionKey({ ...base, set: { dueDate: "2027-01-01", priority: "high" } }));
    expect(actionKey({ kind: "profile_update", field: "sat", value: 1450, fromLabel: null, toLabel: "1450", effect: { opened: [], closed: [], matchesBefore: 0, matchesAfter: 0 } }))
      .toBe("profile_update|sat|1450");
  });
});
