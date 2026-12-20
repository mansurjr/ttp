import { describe, expect, it } from "vitest";
import { ADVISOR_ACTIONS } from "@/config/settings";
import { EXAMPLE_PROFILE, EXAMPLE_TESTS } from "@/config/example-student";
import type { TaskFacts } from "@/logic/advisor-actions";
import { groupRecords, type StudentInput } from "@/logic/evaluate";
import { buildChecked } from "../../scripts/data/checked";
import { ACTION_TOOL_DEFINITIONS, ACTION_TOOLS_PROMPT, isActionToolName, runActionTool, type ActionToolContext } from "./action-tools";
import { toAiProfile } from "./profile";
import { buildToolContext } from "./tool-context";

const TODAY = "2026-12-20";

const student: StudentInput = {
  citizenship: EXAMPLE_PROFILE.citizenship,
  residenceCountry: EXAMPLE_PROFILE.residence_country,
  birthYear: EXAMPLE_PROFILE.birth_year,
  graduationYear: EXAMPLE_PROFILE.graduation_year,
  entryYear: EXAMPLE_PROFILE.entry_year,
  diplomaType: EXAMPLE_PROFILE.diploma_type,
  majorGroup: EXAMPLE_PROFILE.major,
  secondMajorGroup: EXAMPLE_PROFILE.second_major,
  tests: { sat: 1480, ielts: 7.5 },
  wantedCountries: [...EXAMPLE_PROFILE.wanted_countries],
  avoidedCountries: [],
  fundingNeed: EXAMPLE_PROFILE.funding_need,
  budget: { amount: EXAMPLE_PROFILE.budget_amount, currency: EXAMPLE_PROFILE.budget_currency },
};
const profile = toAiProfile({
  profile: { ...EXAMPLE_PROFILE, wanted_countries: [...EXAMPLE_PROFILE.wanted_countries], avoided_countries: [] },
  tests: EXAMPLE_TESTS.map((t) => ({ ...t })),
  activities: [],
  honors: [],
});
const records = groupRecords(buildChecked());
const base = buildToolContext({ profile, student, records, rates: { USD: 1, HKD: 7.8, AED: 3.6725, SAR: 3.75 }, today: TODAY });
const idOf = (slug: string) => records.find((r) => r.university.slug === slug)!.university.id;

const task = (over: Partial<TaskFacts> & { id: string }): TaskFacts => ({
  title: "Write the main essay", dueDate: "2026-12-24", priority: "normal", status: "not_started",
  universityId: null, universityName: null, deadline: "2027-01-05", ...over,
});
const TASKS: TaskFacts[] = [
  task({ id: "t-essay" }),
  task({ id: "t-done", title: "Ask for a letter", status: "done", dueDate: "2026-12-10" }),
  task({ id: "t-late", title: "Send transcript", dueDate: "2026-12-18", priority: null, deadline: null }),
];

const ctx: ActionToolContext = { ...base, tasks: TASKS, savedIds: [idOf("hkust")] };
const run = (name: string, args: unknown) => runActionTool(name, typeof args === "string" ? args : JSON.stringify(args), ctx)!;
const change = (over: Record<string, string>) => ({ task_id: "t-essay", op: "update", title: "", due_date: "", priority: "", ...over });
type Data = Record<string, unknown> & { rejected: { reason: string }[] };

describe("definitions", () => {
  it("are strict and named like the handlers", () => {
    for (const def of ACTION_TOOL_DEFINITIONS) {
      expect(def.function.strict).toBe(true);
      expect(isActionToolName(def.function.name)).toBe(true);
    }
    expect(ACTION_TOOL_DEFINITIONS.map((d) => d.function.name)).toEqual([
      "get_my_tasks", "propose_task_changes", "get_week_plan", "propose_profile_change", "get_my_list", "propose_list_change",
    ]);
  });

  it("say that nothing is saved", () => {
    for (const name of ["propose_task_changes", "propose_profile_change", "propose_list_change"]) {
      expect(ACTION_TOOL_DEFINITIONS.find((d) => d.function.name === name)!.function.description).toMatch(/Saves nothing/);
    }
    expect(ACTION_TOOLS_PROMPT).toMatch(/never save/i);
  });

  it("never take a student ID", () => {
    expect(JSON.stringify(ACTION_TOOL_DEFINITIONS)).not.toMatch(/student_id|profile_id|user_id/);
  });
});

describe("runActionTool", () => {
  it("returns null for other tools and an error for broken arguments", () => {
    expect(runActionTool("search_matches", "{}", ctx)).toBeNull();
    expect(run("propose_task_changes", "{not json").data).toEqual({ error: "invalid_arguments" });
    expect(run("propose_task_changes", { changes: [] }).data).toEqual({ error: "invalid_arguments" });
    expect(run("propose_profile_change", { field: "gpa", value: "4" }).data).toEqual({ error: "invalid_arguments" });
  });

  it("reads tasks with days left counted by code", () => {
    const out = run("get_my_tasks", "");
    const data = out.data as { open: number; done: number; tasks: { task_id: string; days_left: number | null }[] };
    expect(data.open).toBe(2);
    expect(data.done).toBe(1);
    expect(data.tasks.find((t) => t.task_id === "t-late")!.days_left).toBe(-2);
    expect(out.actions).toEqual([]);
  });

  it("gives the week plan from code", () => {
    const data = run("get_week_plan", {}).data as { plan: { task_id: string; reason: string }[] };
    expect(data.plan.map((p) => [p.task_id, p.reason])).toEqual([["t-late", "overdue"], ["t-essay", "due_this_week"]]);
  });
});

describe("propose_task_changes", () => {
  it("turns a valid change into an action and maps '' to unchanged", () => {
    const out = run("propose_task_changes", { changes: [change({ due_date: "2027-01-02" })] });
    expect(out.actions).toHaveLength(1);
    const action = out.actions[0];
    expect(action.kind).toBe("task_update");
    if (action.kind === "task_update") expect(action.set).toEqual({ dueDate: "2027-01-02" });
    expect((out.data as Data).rejected).toEqual([]);
  });

  it("'none' clears the date", () => {
    const out = run("propose_task_changes", { changes: [change({ due_date: "none" })] });
    const action = out.actions[0];
    expect(action.kind === "task_update" && action.set).toEqual({ dueDate: null });
  });

  it("rejects unknown task IDs, duplicates and bad items with a reason", () => {
    const out = run("propose_task_changes", {
      changes: [
        change({ task_id: "someone-elses-task", op: "delete" }),
        change({ op: "complete" }),
        change({ op: "delete" }),
        { task_id: "t-late", op: "explode" },
      ],
    });
    expect(out.actions).toHaveLength(1);
    expect((out.data as Data).rejected).toEqual([
      { task_id: "someone-elses-task", reason: "unknown_task" },
      { task_id: "t-essay", reason: "duplicate_task" },
      { task_id: "t-late", reason: "bad_change" },
    ]);
  });

  it("passes the logic reasons through: past date, after deadline, already done, same", () => {
    const out = run("propose_task_changes", {
      changes: [
        change({ due_date: "2026-12-01" }),
        change({ task_id: "t-done", op: "complete" }),
        change({ task_id: "t-late", title: "Send transcript" }),
      ],
    });
    expect((out.data as Data).rejected.map((r) => r.reason)).toEqual(["past_date", "already_done", "same"]);
    const late = run("propose_task_changes", { changes: [change({ due_date: "2027-02-01" })] });
    expect((late.data as Data).rejected[0].reason).toBe("after_deadline");
  });

  it("rejects a title that is too long instead of dropping it", () => {
    const out = run("propose_task_changes", { changes: [change({ title: "x".repeat(ADVISOR_ACTIONS.taskTitleMaxChars + 1) })] });
    expect((out.data as Data).rejected[0].reason).toBe("bad_title");
  });

  it("caps actions at maxPerCall", () => {
    const many = Array.from({ length: ADVISOR_ACTIONS.maxPerCall + 2 }, (_, i) => task({ id: `t-${i}` }));
    const big: ActionToolContext = { ...ctx, tasks: many };
    const out = runActionTool("propose_task_changes", JSON.stringify({ changes: many.map((t) => change({ task_id: t.id, op: "delete" })) }), big)!;
    expect(out.actions).toHaveLength(ADVISOR_ACTIONS.maxPerCall);
    expect((out.data as Data).rejected.every((r) => r.reason === "too_many")).toBe(true);
  });
});

describe("propose_profile_change", () => {
  it("simulates on a copy and reports the match effect", () => {
    const before = JSON.stringify(ctx.student);
    const out = run("propose_profile_change", { field: "add_country", value: "sa" });
    expect(JSON.stringify(ctx.student)).toBe(before);
    expect(out.actions).toHaveLength(1);
    const action = out.actions[0];
    expect(action.kind).toBe("profile_update");
    if (action.kind !== "profile_update") return;
    expect(action.value).toBe("SA");
    expect(action.effect.matchesBefore).toBe(ctx.items.filter((i) => i.card.list === "match").length);
    // Only universities in the added country can open.
    for (const u of action.effect.opened) expect(records.find((r) => r.university.id === u.id)!.university.country_code).toBe("SA");
    expect(out.ids).toEqual([...action.effect.opened, ...action.effect.closed].map((u) => u.id));
  });

  it("rejects out-of-range values with the logic reason", () => {
    const out = run("propose_profile_change", { field: "sat", value: "1700" });
    expect(out.actions).toEqual([]);
    expect((out.data as { rejected: { reason: string } }).rejected.reason).toBe("out_of_range");
  });

  it("does not show money amounts to the model", () => {
    const out = run("propose_profile_change", { field: "budget_amount", value: "45000" });
    expect(out.actions).toHaveLength(1);
    expect(JSON.stringify(out.data)).not.toMatch(/45,?000|3,?000/);
  });
});

describe("list tools", () => {
  it("reads the saved list", () => {
    const out = run("get_my_list", {});
    expect(out.ids).toEqual([idOf("hkust")]);
  });

  it("proposes add and remove, and rejects unknown or already saved IDs", () => {
    expect(run("propose_list_change", { university_id: idOf("mbzuai"), op: "add" }).actions[0].kind).toBe("list_add");
    expect(run("propose_list_change", { university_id: idOf("hkust"), op: "remove" }).actions[0].kind).toBe("list_remove");
    const again = run("propose_list_change", { university_id: idOf("hkust"), op: "add" });
    expect(again.actions).toEqual([]);
    expect((again.data as { rejected: { reason: string } }).rejected.reason).toBe("already_saved");
    const unknown = run("propose_list_change", { university_id: "made-up", op: "add" });
    expect((unknown.data as { rejected: { reason: string } }).rejected.reason).toBe("unknown_university");
  });
});
