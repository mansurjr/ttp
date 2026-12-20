import { afterEach, describe, expect, it, vi } from "vitest";
import { textToDoc } from "@/logic/essay-doc";
import { buildNameIndex } from "@/logic/essay-names";
import { checkEssayDraft } from "./essays-check";
import { addAiTokens } from "./advisor-tools";
import { claimEssayCheck, releaseEssayCheck } from "./essays-usage";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("./student", () => ({ getStudent: async () => ({ profileId: "student", input: {} }) }));
vi.mock("./essays-draft", async (original) => ({
  ...await original<typeof import("./essays-draft")>(),
  currentModelVersion: () => "test",
  findStoredCheck: async () => null,
}));
vi.mock("./essays-context", () => ({
  loadEssayTarget: async () => ({ university: null, part: null }),
  loadNameIndex: async () => buildNameIndex([]),
  loadOtherEssays: async () => [],
  loadProfileSummary: async () => ({ major: null, secondMajor: null, activities: [], honors: [] }),
}));
vi.mock("./advisor-tools", () => ({ addAiTokens: vi.fn() }));
vi.mock("./essays-usage", () => ({
  claimEssayCheck: vi.fn(async () => ({ allowed: true, used: 1 })),
  releaseEssayCheck: vi.fn(),
}));

const draft = {
  kind: "personal_statement",
  draft: { answers: [{ question: "What did you learn?", doc: textToDoc("I repaired a robot with a friend.") }] },
};

afterEach(() => vi.clearAllMocks());

it("shows a labeled exact practice match with live instant checks and no quota, then treats an edit normally", async () => {
  const { practiceEssay } = await import("./essay-examples");
  const sample = practiceEssay("short_answer");
  const input = { kind: "short_answer", draft: sample.draft, limit: { value: 10, unit: "words" } };
  const result = await checkEssayDraft(input, { runner: null });
  expect(result).toMatchObject({ ok: true, data: { ai: { status: "ready", origin: "practice" } } });
  if (result.ok) expect(result.data.instant).toContainEqual(expect.objectContaining({ code: "length", severity: "fix" }));
  expect(claimEssayCheck).not.toHaveBeenCalled();
  expect((await checkEssayDraft({ ...input, ai: false }, { runner: null }))).toMatchObject({ data: { ai: { status: "not_requested" } } });
  const edited = { ...input, draft: { answers: [{ question: "", doc: textToDoc("Here is my own story.") }] } };
  await checkEssayDraft(edited, { runner: async () => ({ ok: false, reason: "busy", tokens: 0, model: null }) });
  expect(claimEssayCheck).toHaveBeenCalledExactlyOnceWith("student");
});

describe("essay checks without a usable review", () => {
  it.each(["format", "busy"] as const)("returns %s and restores the check even when the provider used tokens", async (reason) => {
    const result = await checkEssayDraft(draft, {
      runner: async () => ({ ok: false, reason, tokens: 100, model: "test" }),
    });
    expect(result).toMatchObject({ ok: true, data: { ai: { status: reason }, inputKey: null } });
    expect(addAiTokens).toHaveBeenCalledWith("student", 200);
    expect(releaseEssayCheck).toHaveBeenCalledExactlyOnceWith("student");
  });

  it("keeps the cost guard when the student cancels a request", async () => {
    const result = await checkEssayDraft(draft, {
      runner: async () => ({ ok: false, reason: "busy", tokens: 100, model: "test" }),
      signal: AbortSignal.abort(),
    });
    expect(result).toMatchObject({ ok: true, data: { ai: { status: "busy" } } });
    expect(releaseEssayCheck).not.toHaveBeenCalled();
  });
});
