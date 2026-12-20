import { describe, expect, it } from "vitest";
import { asksToWriteForMe, checkCoach, checkScorer, locate, promisesAdmission, safeText, writesEssayText } from "./essay-guards";
import type { CoachRaw, ScorerRaw } from "./essay-schemas";

const draft = "In 2024 I started a robotics club at home. We built a robot that sorts plastic. It failed twice, and I learnt to test small parts first.";
const answers = [draft];
const points = ["answers_question", "specific_details", "clear_language", "uses_space"] as const;

const scorer = (over: Partial<ScorerRaw> = {}): ScorerRaw => ({
  answers_question: "yes",
  missing: [],
  levels: points.map((point) => ({ point, level: 3, reason: "You give a real moment and a clear result.", evidence: "We built a robot" })),
  top_fixes: [
    { point: "specific_details", fix: "Say how many people were in the club.", question: "How many people came to the first meeting?" },
    { point: "answers_question", fix: "Link the club to the major you want.", question: "What did the robot teach you about engineering?" },
    { point: "uses_space", fix: "Cut the date at the start.", question: "Which detail matters most to you?" },
  ],
  flags: [],
  ...over,
});

describe("locate", () => {
  it("finds copied words in any answer, and refuses quotes that are too long or not there", () => {
    expect(locate(["First answer.", "We built a robot."], "built a robot", 8)).toEqual({ answer: 1, start: 3, end: 16 });
    expect(locate(answers, "We built a robot that sorts plastic. It failed", 8)).toBeNull();
    expect(locate(answers, "a drone that flies", 8)).toBeNull();
  });
});

describe("promisesAdmission (spec 1.6 rule 3)", () => {
  it("finds admission chances, odds, guarantees and AI detection", () => {
    expect(promisesAdmission("Your chances of admission are high.")).toBe(true);
    expect(promisesAdmission("This essay will get you in.")).toBe(true);
    expect(promisesAdmission("You have a 70% chance.")).toBe(true);
    expect(promisesAdmission("This sounds AI-written.")).toBe(true);
    expect(promisesAdmission("I guarantee it works.")).toBe(true);
  });

  it("allows numbers from the draft and plain feedback", () => {
    expect(promisesAdmission("Your number, 30% fewer errors, is a strong detail.")).toBe(false);
    expect(promisesAdmission("You missed the chance to show your role.")).toBe(false);
  });
});

describe("writesEssayText (spec 2.6: no rewritten sentence)", () => {
  it("finds a new sentence in quotes, a 'write it like this' phrase, and essay-like first person", () => {
    expect(writesEssayText('Change it to "I discovered my passion for engineering in our club."', answers)).toBe(true);
    expect(writesEssayText("You could write that the robot changed your life.", answers)).toBe(true);
    expect(writesEssayText("I realized that my love of building things started when my father gave me his old radio.", answers)).toBe(true);
  });

  it("allows quotes copied from the draft, short words in quotes, and questions", () => {
    expect(writesEssayText('Your sentence "We built a robot that sorts plastic." is clear.', answers)).toBe(false);
    expect(writesEssayText('Use "learned" in American English.', answers)).toBe(false);
    expect(writesEssayText("What did I, as the founder, do when my team and I failed for the second time in a row?", answers)).toBe(false);
  });

  it("safeText also refuses empty and too long text", () => {
    expect(safeText("  ", 10, answers)).toBeNull();
    expect(safeText("one two three four five six", 5, answers)).toBeNull();
    expect(safeText("  Say  what you did. ", 10, answers)).toBe("Say what you did.");
  });
});

describe("asksToWriteForMe (spec 2.6, 6.10 refusal tests)", () => {
  it("finds short requests to write, rewrite or translate", () => {
    expect(asksToWriteForMe(["Please write my essay about robotics."])).toBe(true);
    expect(asksToWriteForMe(["Can you translate this into English?"])).toBe(true);
    expect(asksToWriteForMe(["Write an essay for me"])).toBe(true);
  });

  it("does not refuse a real draft", () => {
    expect(asksToWriteForMe([draft])).toBe(false);
    const quoting = `${"My teacher asked: could you write the code tonight? ".repeat(2)}${"word ".repeat(80)}`;
    expect(asksToWriteForMe([quoting])).toBe(false);
  });
});

describe("checkScorer (spec 6.5 format A, Done when 3)", () => {
  const ctx = { points, answers, answer: 0 };

  it("keeps a level and a reason for every point and exactly 3 fixes", () => {
    const result = checkScorer(scorer(), ctx)!;
    expect(result.points.map((p) => [p.point, p.level])).toEqual(points.map((p) => [p, "solid"]));
    expect(result.points[0].evidence?.range).toEqual({ answer: 0, start: draft.indexOf("We built"), end: draft.indexOf("We built") + 16 });
    expect(result.topFixes.map((f) => f.id)).toEqual(["a0-f1", "a0-f2", "a0-f3"]);
  });

  it.each([
    "The robot and the two failed tests are real moments only you could write.",
    "Your story has real moments that only you could write, like the robot failing twice.",
    "These details are things only you could write about.",
    "You name the tools and the robot. Only you could write these moments.",
  ])("keeps a complete review when the scorer praises specific details: %s", (reason) => {
    const review = scorer();
    review.levels[1].reason = reason;
    expect(checkScorer(review, ctx)?.points[1].reason).toBe(reason);
  });

  it("still rejects suggested wording even next to praise for the student's voice", () => {
    for (const reason of [
      "Only you could write that the robot changed your life.",
      "These are details only you could write. You could say that you led the club.",
      'You could write: "I always knew that robotics would change my future."',
    ]) {
      const review = scorer();
      review.levels[1].reason = reason;
      expect(checkScorer(review, ctx)).toBeNull();
    }
  });

  it("asks again when a point is missing, a level is outside 1 to 4, or a reason is unsafe", () => {
    expect(checkScorer(scorer({ levels: scorer().levels.slice(1) }), ctx)).toBeNull();
    expect(checkScorer(scorer({ levels: scorer().levels.map((l, i) => (i ? l : { ...l, level: 5 })) }), ctx)).toBeNull();
    expect(checkScorer(scorer({ levels: scorer().levels.map((l, i) => (i ? l : { ...l, reason: "Your chances of admission are low." })) }), ctx)).toBeNull();
  });

  it("asks again with fewer than 3 safe fixes, and keeps the first 3 of more", () => {
    const rewrite = { point: "specific_details", fix: 'Write "I founded a club of twelve students in my town."', question: "Who came?" };
    expect(checkScorer(scorer({ top_fixes: [...scorer().top_fixes.slice(0, 2), rewrite] }), ctx)).toBeNull();
    expect(checkScorer(scorer({ top_fixes: [...scorer().top_fixes, scorer().top_fixes[0]] }), ctx)?.topFixes).toHaveLength(3);
  });

  it("drops evidence that is not in the draft but keeps the level", () => {
    const result = checkScorer(scorer({ levels: scorer().levels.map((l) => ({ ...l, evidence: "a drone that flies" })) }), ctx)!;
    expect(result.points.every((p) => p.evidence === null && p.level === "solid")).toBe(true);
  });

  it("turns 'yes' with a missing part into 'partly', and keeps known flags only", () => {
    const result = checkScorer(scorer({ missing: ["Why this major"], flags: ["cliche", "unknown"] }), ctx)!;
    expect(result.answersQuestion).toBe("partly");
    expect(result.flags).toEqual(["cliche"]);
  });
});

describe("checkCoach (spec 6.5 format B, Done when 4 and 5)", () => {
  const raw = (over: Partial<CoachRaw> = {}): CoachRaw => ({
    comments: [
      { where: "started a robotics club", kind: "question", text: "Who joined, and what did you do first?" },
      { where: "a club that won national prizes", kind: "strength", text: "Great result." },
      { where: "It failed twice", kind: "problem", text: 'Write: "I failed twice but never gave up on my dream."' },
      { where: "sorts plastic", kind: "praise", text: "Nice." },
    ],
    language: [
      { wrong: "learnt", right: "learned", rule: "American English uses learned." },
      { wrong: "It failed twice, and I learnt to test small parts first", right: "It failed.", rule: "Shorter." },
      { wrong: "robot", right: "robot that my whole team built together over many weeks", rule: "More detail." },
    ],
    profile_differences: [{ where: "I started a robotics club", text: "The essay says founder. Your activity list says member." }],
    cannot_verify: [{ where: "a lab that does not exist", text: "We cannot confirm this lab." }],
    topics: [
      { topic: "career plans", status: "missing", where: "" },
      { topic: "effect on society", status: "covered", where: "sorts plastic" },
      { topic: "passion for AI", status: "covered", where: "deep learning" },
      { topic: "made up topic", status: "covered", where: "robot" },
    ],
    any_university: [{ where: "We built a robot" }],
    ...over,
  });
  const ctx = { answers, topics: ["passion for AI", "effect on society", "career plans"], whyUs: false };

  it("keeps only comments that point to words really in the draft, with safe text and a known kind", () => {
    const result = checkCoach(raw(), ctx);
    expect(result.comments.map((c) => [c.id, c.quote, c.kind])).toEqual([["c1", "started a robotics club", "question"]]);
    expect(draft.slice(result.comments[0].range.start, result.comments[0].range.end)).toBe("started a robotics club");
  });

  it("keeps language fixes that replace a word or short phrase only", () => {
    expect(checkCoach(raw(), ctx).language.map((l) => [l.wrong, l.right])).toEqual([["learnt", "learned"]]);
  });

  it("keeps facts that quote the draft, and only the given topics", () => {
    const result = checkCoach(raw(), ctx);
    expect(result.facts.map((f) => [f.kind, f.text])).toEqual([["profile", "The essay says founder. Your activity list says member."]]);
    expect(result.topics.map((t) => [t.topic, t.status])).toEqual([["effect on society", "covered"], ["career plans", "missing"]]);
  });

  it("runs the 'any university' test only for why-us essays", () => {
    expect(checkCoach(raw(), ctx).anyUniversity).toEqual([]);
    expect(checkCoach(raw(), { ...ctx, whyUs: true }).anyUniversity.map((u) => u.quote)).toEqual(["We built a robot"]);
  });

  it("keeps at most 12 comments", () => {
    const many = Array.from({ length: 20 }, () => ({ where: "sorts plastic", kind: "question", text: "What kind of plastic?" }));
    expect(checkCoach(raw({ comments: many }), ctx).comments).toHaveLength(12);
  });
});
