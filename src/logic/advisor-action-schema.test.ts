import { describe, expect, it } from "vitest";
import { parseAdvisorAction } from "./advisor-action-schema";

const ID = "6f1c1d2e-3a4b-4c5d-8e9f-0a1b2c3d4e5f";
const update = {
  kind: "task_update", key: "k", taskId: ID, title: "Send SAT scores",
  set: { dueDate: "2027-01-10" },
  before: { title: "Send SAT scores", dueDate: null, priority: "normal", status: "not_started" },
};

describe("parseAdvisorAction", () => {
  it("accepts every kind in its exact shape", () => {
    expect(parseAdvisorAction(update)).not.toBeNull();
    expect(parseAdvisorAction({ kind: "task_delete", key: "k", taskId: ID, title: "x" })).not.toBeNull();
    expect(parseAdvisorAction({ kind: "list_add", key: "k", universityId: ID, name: "MIT" })).not.toBeNull();
    expect(parseAdvisorAction({ kind: "list_remove", key: "k", universityId: ID, name: "MIT" })).not.toBeNull();
    expect(parseAdvisorAction({
      kind: "profile_update", key: "k", field: "sat", value: 1450, fromLabel: null, toLabel: "1450",
      effect: { opened: [{ id: ID, name: "MIT" }], closed: [], matchesBefore: 1, matchesAfter: 2 },
    })).not.toBeNull();
  });

  it("rejects extra keys, unknown kinds and non-uuid ids", () => {
    expect(parseAdvisorAction({ ...update, profileId: ID })).toBeNull();
    expect(parseAdvisorAction({ ...update, set: { dueDate: "2027-01-10", description: "x" } })).toBeNull();
    expect(parseAdvisorAction({ ...update, kind: "task_create" })).toBeNull();
    expect(parseAdvisorAction({ ...update, taskId: "1" })).toBeNull();
    expect(parseAdvisorAction(null)).toBeNull();
  });

  it("rejects bad dates, an empty set, in_progress, and status mixed with other fields", () => {
    expect(parseAdvisorAction({ ...update, set: { dueDate: "10/01/2027" } })).toBeNull();
    expect(parseAdvisorAction({ ...update, set: {} })).toBeNull();
    expect(parseAdvisorAction({ ...update, set: { status: "in_progress" } })).toBeNull();
    expect(parseAdvisorAction({ ...update, set: { status: "done", title: "x" } })).toBeNull();
    expect(parseAdvisorAction({ ...update, set: { status: "done" } })).not.toBeNull();
    expect(parseAdvisorAction({ ...update, set: { dueDate: null } })).not.toBeNull();
  });

  it("bounds lengths", () => {
    expect(parseAdvisorAction({ ...update, set: { title: "a".repeat(201) } })).toBeNull();
    expect(parseAdvisorAction({ ...update, set: { title: "   " } })).toBeNull();
    expect(parseAdvisorAction({ kind: "list_add", key: "k", universityId: ID, name: "a".repeat(301) })).toBeNull();
  });
});
