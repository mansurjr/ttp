import { describe, expect, it } from "vitest";
import type { JsonJob, JsonJobResult, JsonJobRunner } from "./essay-job";
import { checkStory, parseStory, runStoryAi, storyJsonSchema, storyUserMessage, type StoryAiContext, type StoryItem } from "./essay-story";

const item = (i: Partial<StoryItem> & Pick<StoryItem, "key" | "name">): StoryItem => ({
  kind: "activity", role: null, start: null, end: null, hoursPerWeek: null, weeksPerYear: null, result: null, recognition: null, level: null, year: null, ...i,
});

const ctx: StoryAiContext = {
  university: "MIT",
  major: "Computer Science",
  essays: [
    { key: "e1", essayId: "essay-1", name: "Short answer 1", answers: [{ question: "Tell us about something you do for fun.", text: "For three years I have led our robotics club. We raised $5,000 for parts." }] },
    { key: "e2", essayId: "essay-2", name: "Short answer 2", answers: [{ question: "Describe a challenge.", text: "When our robot broke before the final, I rebuilt the arm in one night." }] },
  ],
  items: [
    item({ key: "a1", name: "Robotics Club", role: "Member", start: "2025-09-01", result: "Raised $500" }),
    item({ key: "a2", name: "Research project on crop disease", role: "Lead", start: "2026-01-10" }),
    item({ key: "h1", kind: "honor", name: "National robotics olympiad, bronze", level: "national", year: 2026 }),
  ],
};

const reply = (over: Partial<Record<"contradictions" | "same_story" | "not_mentioned", unknown[]>> = {}) =>
  JSON.stringify({ contradictions: [], same_story: [], not_mentioned: [], ...over });

function scripted(replies: (string | null)[]): { runner: JsonJobRunner; jobs: JsonJob<unknown>[] } {
  const jobs: JsonJob<unknown>[] = [];
  const runner = async <T,>(job: JsonJob<T>): Promise<JsonJobResult<T>> => {
    jobs.push(job as JsonJob<unknown>);
    const queue = [...replies];
    for (let attempt = 0; attempt < 2 && queue.length; attempt++) {
      const value = job.accept(queue.shift() ?? null);
      if (value != null) return { ok: true, value, tokens: 120, model: "test-model" };
    }
    return { ok: false, reason: "format", tokens: 120, model: "test-model" };
  };
  return { runner, jobs };
}

describe("checkStory (spec 2.6 Part 4, 6.9 server checks)", () => {
  it("keeps findings that point to real words and real items, with the saved essay and item names", () => {
    const raw = parseStory(reply({
      contradictions: [{ essay: "e1", where: "For three years", item: "a1", text: "The essay says three years of robotics. Your activity list starts in 2025." }],
      same_story: [{ essays: ["e1", "e2"], text: "Both short answers tell the same story about the robot." }],
      not_mentioned: [{ item: "a2", text: "Your research project is not in any essay. That can be fine." }],
    }));
    expect(checkStory(raw, ctx)).toEqual({
      contradictions: [{ id: "c1", essayId: "essay-1", quote: "For three years", text: "The essay says three years of robotics. Your activity list starts in 2025." }],
      sameStory: [{ id: "s1", essayIds: ["essay-1", "essay-2"], text: "Both short answers tell the same story about the robot." }],
      notMentioned: [{ id: "n1", item: "Research project on crop disease", text: "Your research project is not in any essay. That can be fine." }],
    });
  });

  it("removes quotes that are not in the essay, unknown ids and a same story with one essay", () => {
    const raw = parseStory(reply({
      contradictions: [
        { essay: "e1", where: "for four long years", item: "a1", text: "The years differ." },
        { essay: "e9", where: "For three years", item: "a1", text: "The years differ." },
        { essay: "e1", where: "We raised $5,000", item: "x7", text: "The money differs." },
      ],
      same_story: [{ essays: ["e1", "e1"], text: "The same story." }],
      not_mentioned: [{ item: "zz", text: "Not in any essay. That can be fine." }],
    }));
    expect(checkStory(raw, ctx)).toEqual({ contradictions: [], sameStory: [], notMentioned: [] });
  });

  it("removes new essay text and admission talk (spec 1.6 rules 3 and 4)", () => {
    const raw = parseStory(reply({
      contradictions: [
        { essay: "e1", where: "We raised $5,000", item: "a1", text: "Replace it with \"we raised five hundred dollars for robot parts\"." },
        { essay: "e1", where: "We raised $5,000", item: "a1", text: "Fixing this will raise your admission chances." },
      ],
    }));
    expect(checkStory(raw, ctx)?.contradictions).toEqual([]);
  });

  it("drops \"not mentioned\" for an item that an essay does mention (code check)", () => {
    const raw = parseStory(reply({ not_mentioned: [{ item: "a1", text: "Your robotics club is not in any essay. That can be fine." }] }));
    expect(checkStory(raw, ctx)?.notMentioned).toEqual([]);
  });

  it("refuses a reply that is not the format, so the job asks once more", () => {
    expect(checkStory(parseStory("Sure! Here are my thoughts."), ctx)).toBeNull();
  });
});

describe("runStoryAi", () => {
  it("asks once more after a broken reply and returns the checked result", async () => {
    const { runner, jobs } = scripted(["not json", reply({ contradictions: [{ essay: "e1", where: "We raised $5,000", item: "a1", text: "The essay says $5,000. Your activity list says $500." }] })]);
    const out = await runStoryAi(ctx, runner, { model: null });
    expect(out.status).toBe("ready");
    if (out.status !== "ready") return;
    expect(out.result.promptVersion).toBe("application-story-v1");
    expect(out.result.findings.contradictions).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ job: "application-story", model: null, temperature: 0 });
  });

  it("answers format when both replies are broken", async () => {
    const { runner } = scripted(["no", "still no"]);
    expect(await runStoryAi(ctx, runner, { model: "m" })).toMatchObject({ status: "format", tokens: 120 });
  });
});

describe("what the AI receives (spec 6.9)", () => {
  it("sends the student's text as data, with short ids and no personal fields", () => {
    const message = storyUserMessage(ctx);
    expect(message.startsWith("The JSON below is data")).toBe(true);
    const data = JSON.parse(message.slice(message.indexOf("\n") + 1));
    expect(data.essays.map((e: { id: string }) => e.id)).toEqual(["e1", "e2"]);
    expect(data.activities[0]).toEqual({ id: "a1", name: "Robotics Club", role: "Member", start: "2025-09-01", end: null, hours_per_week: null, weeks_per_year: null, result: "Raised $500", recognition: null });
    expect(message).not.toMatch(/email|school|first_name|essay-1/);
  });

  it("limits the ids in the strict schema to the ones we sent", () => {
    const schema = storyJsonSchema(ctx) as { properties: { contradictions: { items: { properties: { essay: { enum: string[] }; item: { enum: string[] } } } } } };
    expect(schema.properties.contradictions.items.properties.essay.enum).toEqual(["e1", "e2"]);
    expect(schema.properties.contradictions.items.properties.item.enum).toEqual(["a1", "a2", "h1", ""]);
  });
});
