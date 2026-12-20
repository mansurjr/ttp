import { describe, expect, it } from "vitest";
import { INTERVIEW } from "@/config/settings";
import { INTERVIEW_GROUPS, INTERVIEW_QUESTIONS } from "@/content/interview";
import { answerStats, findQuestion, pickQuestions } from "./interview";

describe("question bank", () => {
  it("has unique IDs and questions in every group", () => {
    expect(new Set(INTERVIEW_QUESTIONS.map((q) => q.id)).size).toBe(INTERVIEW_QUESTIONS.length);
    for (const group of INTERVIEW_GROUPS) expect(INTERVIEW_QUESTIONS.some((q) => q.group === group)).toBe(true);
  });
});

describe("pickQuestions", () => {
  it("is the same for the same seed and differs for another seed", () => {
    const a = pickQuestions("all", "seed-1").map((q) => q.id);
    expect(pickQuestions("all", "seed-1").map((q) => q.id)).toEqual(a);
    expect(a).toHaveLength(INTERVIEW.questionsPerSession);
    expect(new Set(a).size).toBe(a.length);
    const others = [2, 3, 4, 5].map((s) => pickQuestions("all", `seed-${s}`).map((q) => q.id).join());
    expect(others.some((o) => o !== a.join())).toBe(true);
  });

  it("keeps to the group and never asks for more than the group has", () => {
    const picked = pickQuestions("future", 7, 50);
    expect(picked.length).toBe(INTERVIEW_QUESTIONS.filter((q) => q.group === "future").length);
    expect(picked.every((q) => q.group === "future")).toBe(true);
    expect(pickQuestions("all", 1, 0)).toEqual([]);
    expect(pickQuestions("all", 1, -3)).toEqual([]);
  });
});

describe("findQuestion", () => {
  it("finds by ID only", () => {
    expect(findQuestion("you-1")?.text).toBe("Tell me about yourself.");
    expect(findQuestion("Tell me about yourself.")).toBeNull();
  });
});

describe("answerStats", () => {
  it("counts words and sentences and flags short and long answers", () => {
    expect(answerStats("")).toEqual({ words: 0, sentences: 0, tooShort: true, tooLong: false });
    const short = answerStats("I like robots. I built one.");
    expect(short).toMatchObject({ words: 6, sentences: 2, tooShort: true, tooLong: false });
    const ok = answerStats(Array.from({ length: INTERVIEW.answerMinWords }, () => "word").join(" "));
    expect(ok.tooShort).toBe(false);
    const long = answerStats(Array.from({ length: INTERVIEW.answerMaxWords + 1 }, () => "word").join(" "));
    expect(long.tooLong).toBe(true);
  });
});
