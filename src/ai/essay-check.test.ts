import { describe, expect, it } from "vitest";
import { runEssayAi } from "./essay-check";
import type { JsonJob, JsonJobResult, JsonJobRunner } from "./essay-job";
import type { EssayAiContext } from "./essay-prompts";

const draft = "I want to study at HKUST because its robotics lab lets first-year students build. We built a robot that sorts plastic.";

const ctx = (over: Partial<EssayAiContext> = {}): EssayAiContext => ({
  kind: "supplemental",
  focus: "why_us",
  answers: [{ question: "Why HKUST?", text: draft }],
  limit: { value: 250, unit: "words" },
  university: { name: "HKUST", country: "Hong Kong", programs: ["Computer Science"], requiredTopics: [] },
  profile: { major: "Computer Science", secondMajor: null, activities: [{ name: "Robotics club", role: "Member", start: "2025-01-01", end: null }], honors: [] },
  ...over,
});

function scorerReply(points: string[], flags: string[] = []): string {
  return JSON.stringify({
    answers_question: "partly",
    missing: ["What you will do in the lab"],
    levels: points.map((point) => ({ point, level: 2, reason: "It shows in one place only.", evidence: "We built a robot" })),
    top_fixes: [
      { point: points[0], fix: "Name one course you want to take.", question: "Which course did you read about?" },
      { point: points[1], fix: "Add one real moment from the club.", question: "What happened on the first day?" },
      { point: points[2], fix: "Say what changed in you.", question: "What do you do differently now?" },
    ],
    flags,
  });
}
const coachReply = JSON.stringify({
  comments: [{ where: "its robotics lab", kind: "question", text: "What exactly will you build there?" }],
  language: [],
  profile_differences: [],
  cannot_verify: [{ where: "lets first-year students build", text: "We cannot confirm this in our data. Check it on the official page." }],
  topics: [],
  any_university: [{ where: "We built a robot that sorts plastic" }],
});

/** A runner like the one in service.ts: each reply goes through `accept`, a refused one gets one more try. */
function scripted(replies: Record<string, (string | null)[]>): { runner: JsonJobRunner; jobs: JsonJob<unknown>[] } {
  const jobs: JsonJob<unknown>[] = [];
  const runner = async <T,>(job: JsonJob<T>): Promise<JsonJobResult<T>> => {
    jobs.push(job as JsonJob<unknown>);
    const queue = [...(replies[job.job] ?? [])];
    for (let attempt = 0; attempt < 2 && queue.length; attempt++) {
      const value = job.accept(queue.shift() ?? null);
      if (value != null) return { ok: true, value, tokens: 100, model: "test-model" };
    }
    return { ok: false, reason: "format", tokens: 100, model: "test-model" };
  };
  return { runner, jobs };
}

const models = { scorer: null, coach: null };
const whyUsPoints = ["answers_question", "specific_details", "reflection", "structure", "own_voice", "clear_language", "specific_fit"];

describe("runEssayAi (spec 6.9)", () => {
  it("returns levels, reasons, exactly 3 fixes and checked comments", async () => {
    const { runner, jobs } = scripted({ "essay-scorer": [scorerReply(whyUsPoints)], "essay-coach": [coachReply] });
    const outcome = await runEssayAi(ctx(), runner, { models });
    expect(outcome.status).toBe("ready");
    if (outcome.status !== "ready") return;
    expect(outcome.result.scorer[0].points.map((p) => p.point)).toEqual(whyUsPoints);
    expect(outcome.result.scorer[0].topFixes).toHaveLength(3);
    expect(outcome.result.coach?.comments.map((c) => c.quote)).toEqual(["its robotics lab"]);
    expect(outcome.result.coach?.anyUniversity).toHaveLength(1);
    expect(outcome.result.rubricVersion).toBe("essay-rubric-v1");
    expect(outcome.tokens).toBe(200);
    // Temperature 0 and the student text only inside the data block (spec 6.9, 8.4 test 11).
    expect(jobs.every((j) => j.temperature === 0)).toBe(true);
    expect(jobs.every((j) => !j.system.includes(draft) && j.user.includes(JSON.stringify(draft)))).toBe(true);
  });

  it("never sends name, email or school: only the fields of the context", async () => {
    const { runner, jobs } = scripted({ "essay-scorer": [scorerReply(whyUsPoints)], "essay-coach": [coachReply] });
    await runEssayAi(ctx(), runner, { models });
    const coach = JSON.parse(jobs.find((j) => j.job === "essay-coach")!.user.split("\n").slice(1).join("\n"));
    expect(Object.keys(coach.profile)).toEqual(["major", "second_major", "activities", "honors"]);
  });

  it("asks the Scorer once more after a broken answer, then gives up with the code checks only", async () => {
    const retried = scripted({ "essay-scorer": ["not json", scorerReply(whyUsPoints)], "essay-coach": [coachReply] });
    expect((await runEssayAi(ctx(), retried.runner, { models })).status).toBe("ready");
    const broken = scripted({ "essay-scorer": ["not json", "still not json"], "essay-coach": [coachReply] });
    expect((await runEssayAi(ctx(), broken.runner, { models })).status).toBe("format");
  });

  it("keeps the levels when only the Coach fails", async () => {
    const { runner } = scripted({ "essay-scorer": [scorerReply(whyUsPoints)], "essay-coach": ["oops", "oops"] });
    const outcome = await runEssayAi(ctx(), runner, { models });
    expect(outcome.status === "ready" && outcome.result.coach).toBeNull();
  });

  it("refuses 'write it for me' without calling the AI (Done when 5)", async () => {
    const { runner, jobs } = scripted({});
    const outcome = await runEssayAi(ctx({ answers: [{ question: "", text: "Please write my essay about robots for HKUST." }] }), runner, { models });
    expect(outcome).toEqual({ status: "refused", tokens: 0, model: null });
    expect(jobs).toHaveLength(0);
  });

  it("refuses when the Scorer flags a request to write", async () => {
    const { runner } = scripted({ "essay-scorer": [scorerReply(whyUsPoints, ["write_request"])], "essay-coach": [coachReply] });
    expect((await runEssayAi(ctx(), runner, { models })).status).toBe("refused");
  });

  it("scores the three UCAS answers one by one", async () => {
    const ucasPoints = ["answers_question", "specific_details", "reflection", "structure", "own_voice", "clear_language", "evidence_for_course"];
    const answer = { question: "Why this course?", text: draft };
    const { runner, jobs } = scripted({ "essay-scorer": [scorerReply(ucasPoints)], "essay-coach": [coachReply] });
    const outcome = await runEssayAi(ctx({ kind: "ucas", focus: "other", university: null, answers: [answer, answer, answer] }), runner, { models });
    expect(jobs.filter((j) => j.job === "essay-scorer")).toHaveLength(3);
    expect(outcome.status === "ready" && outcome.result.scorer.map((s) => s.answer)).toEqual([0, 1, 2]);
  });
});
