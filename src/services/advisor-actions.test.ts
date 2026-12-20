// applyAdvisorAction end to end with a fake database: re-validation, own rows only, the exact write.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { actionKey, type AdvisorAction } from "@/logic/advisor-actions";
import type { Student } from "./student";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("./student", () => ({ evaluateAll: vi.fn(async () => ({ items: [], rateDates: {} })) }));

interface Call { table: string; op: string; filters: [string, unknown][]; payload?: unknown }
const fake = { calls: [] as Call[], tasks: [] as Record<string, unknown>[], saved: [] as string[], unis: [] as { id: string; name: string }[] };

function query(table: string) {
  const call: Call = { table, op: "select", filters: [] };
  let single = false;
  const answer = () => {
    fake.calls.push(call);
    const match = (row: Record<string, unknown>) => call.filters.every(([k, v]) => row[k] === v);
    if (table === "tasks") {
      const rows = fake.tasks.filter(match);
      return { data: single ? rows[0] ?? null : rows, error: null };
    }
    if (table === "universities") {
      const rows = fake.unis.filter((u) => match(u as never));
      return { data: single ? rows[0] ?? null : rows, error: null };
    }
    if (table === "saved_universities") {
      const rows = fake.saved.map((university_id) => ({ profile_id: "p1", university_id })).filter(match);
      return { data: rows, error: null };
    }
    return { data: single ? { id: "p1" } : [], error: null };
  };
  const builder: Record<string, unknown> = {
    select: () => builder, order: () => builder, in: () => builder, returns: () => builder,
    eq: (k: string, v: unknown) => { call.filters.push([k, v]); return builder; },
    update: (p: unknown) => { call.op = "update"; call.payload = p; return builder; },
    insert: (p: unknown) => { call.op = "insert"; call.payload = p; return builder; },
    delete: () => { call.op = "delete"; return builder; },
    maybeSingle: () => { single = true; return builder; },
    then: (resolve: (v: unknown) => unknown) => resolve(answer()),
  };
  return builder;
}

const { createClient } = await import("@/lib/supabase/server");
const { applyAdvisorAction } = await import("./advisor-actions");

const TASK = "11111111-1111-4111-8111-111111111111";
const UNI = "22222222-2222-4222-8222-222222222222";
const TODAY = "2026-12-20";
const student = {
  profileId: "p1", timeZone: "Asia/Tashkent",
  input: { tests: { sat: 1400 }, budget: { amount: 20000, currency: "USD" }, entryYear: 2027, wantedCountries: ["US"], avoidedCountries: ["DE"] },
} as unknown as Student;

function taskUpdate(set: Extract<AdvisorAction, { kind: "task_update" }>["set"]): AdvisorAction {
  const draft = { kind: "task_update" as const, taskId: TASK, title: "Essay", set, before: { title: "Essay", dueDate: null, priority: "normal" as const, status: "not_started" as const } };
  return { ...draft, key: actionKey(draft) };
}
const writes = () => fake.calls.filter((c) => c.op !== "select");

beforeEach(() => {
  fake.calls = [];
  fake.tasks = [{ id: TASK, profile_id: "p1", university_id: null, title: "Essay", due_date: null, priority: "normal", status: "not_started" }];
  fake.saved = [];
  fake.unis = [{ id: UNI, name: "Real Name" }];
  vi.mocked(createClient).mockResolvedValue({ from: query } as never);
});

describe("applyAdvisorAction: tasks", () => {
  it("writes the re-validated change to this profile's row only", async () => {
    expect(await applyAdvisorAction(student, taskUpdate({ dueDate: "2027-01-15" }), TODAY)).toEqual({ ok: true });
    const [w] = writes();
    expect(w).toMatchObject({ table: "tasks", op: "update", payload: { due_date: "2027-01-15" } });
    expect(w.filters).toEqual([["id", TASK], ["profile_id", "p1"]]);
  });

  it("returns not_found for a task of another profile", async () => {
    fake.tasks[0].profile_id = "other";
    expect(await applyAdvisorAction(student, taskUpdate({ dueDate: "2027-01-15" }), TODAY)).toEqual({ ok: false, reason: "not_found" });
    expect(writes()).toEqual([]);
  });

  it("re-runs the date rules on the server", async () => {
    expect(await applyAdvisorAction(student, taskUpdate({ dueDate: "2026-12-01" }), TODAY)).toEqual({ ok: false, reason: "past_date" });
    expect(writes()).toEqual([]);
  });

  it("is stale when the task changed after the card was shown", async () => {
    fake.tasks[0].title = "Essay v2";
    expect(await applyAdvisorAction(student, taskUpdate({ dueDate: "2027-01-15" }), TODAY)).toEqual({ ok: false, reason: "stale" });
  });

  it("is stale when the client's set is not what code would produce", async () => {
    // Code adds "urgent" for a date 1 day out; a forged card without it does not match.
    expect(await applyAdvisorAction(student, taskUpdate({ dueDate: "2026-12-21" }), TODAY)).toEqual({ ok: false, reason: "stale" });
    expect(await applyAdvisorAction(student, taskUpdate({ dueDate: "2026-12-21", priority: "urgent" }), TODAY)).toEqual({ ok: true });
  });

  it("completes with completed_at, and deletes only own rows", async () => {
    expect(await applyAdvisorAction(student, taskUpdate({ status: "done" }), TODAY)).toEqual({ ok: true });
    expect(writes()[0].payload).toMatchObject({ status: "done", completed_at: expect.any(String) });
    fake.calls = [];
    expect(await applyAdvisorAction(student, { kind: "task_delete", key: "k", taskId: TASK, title: "Essay" }, TODAY)).toEqual({ ok: true });
    expect(writes()[0]).toMatchObject({ table: "tasks", op: "delete", filters: [["id", TASK], ["profile_id", "p1"]] });
  });
});

describe("applyAdvisorAction: profile and list", () => {
  const profile = (field: "sat" | "add_country" | "entry_year", value: number | string, fromLabel: string | null): AdvisorAction => ({
    kind: "profile_update", key: "k", field, value, fromLabel, toLabel: String(value),
    effect: { opened: [], closed: [], matchesBefore: 0, matchesAfter: 0 },
  });

  it("saves a taken score on the 400-1600 scale", async () => {
    expect(await applyAdvisorAction(student, profile("sat", 1450, "1400"), TODAY)).toEqual({ ok: true });
    expect(writes()[0]).toMatchObject({ table: "test_scores", op: "insert", payload: { profile_id: "p1", test_type: "sat", status: "taken", overall: 1450, score_scale: "400-1600" } });
  });

  it("re-checks ranges and the shown 'from' value", async () => {
    expect(await applyAdvisorAction(student, profile("sat", 1455, "1400"), TODAY)).toEqual({ ok: false, reason: "bad_step" });
    expect(await applyAdvisorAction(student, profile("entry_year", 2035, "2027"), TODAY)).toEqual({ ok: false, reason: "out_of_range" });
    expect(await applyAdvisorAction(student, profile("sat", 1450, "1300"), TODAY)).toEqual({ ok: false, reason: "stale" });
    expect(writes()).toEqual([]);
  });

  it("adding a wanted country also drops it from avoided", async () => {
    expect(await applyAdvisorAction(student, profile("add_country", "DE", "US"), TODAY)).toEqual({ ok: true });
    expect(writes()[0]).toMatchObject({ table: "profiles", op: "update", filters: [["id", "p1"]], payload: { wanted_countries: ["US", "DE"], avoided_countries: [] } });
  });

  it("list changes use the catalog name and the saved list on the server", async () => {
    expect(await applyAdvisorAction(student, { kind: "list_add", key: "k", universityId: UNI, name: "Fake" }, TODAY)).toEqual({ ok: true });
    expect(writes()[0]).toMatchObject({ table: "saved_universities", op: "insert", payload: { profile_id: "p1", university_id: UNI } });
    fake.saved = [UNI];
    expect(await applyAdvisorAction(student, { kind: "list_add", key: "k", universityId: UNI, name: "x" }, TODAY)).toEqual({ ok: false, reason: "already_saved" });
    fake.unis = [];
    expect(await applyAdvisorAction(student, { kind: "list_remove", key: "k", universityId: UNI, name: "x" }, TODAY)).toEqual({ ok: false, reason: "not_found" });
  });
});
