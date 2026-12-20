import { describe, expect, it } from "vitest";
import type { CheckLine, EssayRef } from "./application-check";
import { mentionsItem, storyConflicts, storyLines, type CheckActivity } from "./application-check-story";

const today = "2026-12-20";
const activity = (a: Partial<CheckActivity> & Pick<CheckActivity, "id" | "name">): CheckActivity => ({ role: null, startDate: null, endDate: null, ...a });
const robotics = activity({ id: "a1", name: "Robotics Club", role: "Member", startDate: "2025-09-01" });
const debate = activity({ id: "a2", name: "Debate Club", role: "Member", startDate: "2024-02-01" });
const conflicts = (text: string, activities: CheckActivity[] = [robotics, debate]) => storyConflicts([{ id: "e1", texts: [text] }], activities, today);

describe("storyConflicts: years (spec 2.6 Part 4: \"3 years of robotics, the activity list starts in 2025\")", () => {
  it("finds more years in the essay than in the activity list", () => {
    const [c] = conflicts("I have spent 3 years building robots in our robotics club.");
    expect(c).toMatchObject({ kind: "years", claimed: 3, startYear: 2025, activityId: "a1", quote: "3 years" });
    expect("I have spent 3 years building robots in our robotics club.".slice(c.span.start, c.span.end)).toBe("3 years");
  });

  it("reads number words and allows rounding up (1 year and 4 months is \"two years\")", () => {
    expect(conflicts("For three years the robotics club was my second home.")).toHaveLength(1);
    expect(conflicts("For two years the robotics club was my second home.")).toEqual([]);
  });

  it("does not read an age, a time ago or a plan as a duration", () => {
    expect(conflicts("I was 17 years old when I joined the robotics club.")).toEqual([]);
    expect(conflicts("Five years ago I watched a robotics competition on TV.")).toEqual([]);
    expect(conflicts("In two years I want to lead the robotics club.")).toEqual([]);
  });

  it("needs every own word of the activity name in the sentence", () => {
    const olympiad = activity({ id: "a3", name: "Math Olympiad Team", startDate: "2026-01-10" });
    expect(conflicts("I have loved math for 5 years.", [olympiad])).toEqual([]);
    expect(conflicts("I have trained for the math olympiad for 5 years.", [olympiad])).toHaveLength(1);
  });

  it("skips a sentence that names two activities equally", () => {
    expect(conflicts("For 4 years I did robotics and debate.", [activity({ id: "x", name: "Robotics", startDate: "2025-01-01" }), activity({ id: "y", name: "Debate", startDate: "2025-01-01" })])).toEqual([]);
  });
});

describe("storyConflicts: start year and role", () => {
  it("finds a start year before the one in the list", () => {
    expect(conflicts("I have been in the robotics club since 2021.")).toMatchObject([{ kind: "since", claimedYear: 2021, startYear: 2025, quote: "since 2021" }]);
    expect(conflicts("In 2022, I joined the robotics club.")).toMatchObject([{ kind: "since", claimedYear: 2022 }]);
    expect(conflicts("I have been in the robotics club since 2025.")).toEqual([]);
  });

  it("finds a lead role that the list does not show (spec: \"The essay says founder. Your activity list says member.\")", () => {
    expect(conflicts("I founded the debate club in my second year.")).toMatchObject([{ kind: "role", essayRole: "founder", listRole: "Member", activityId: "a2" }]);
    expect(conflicts("As captain of the robotics club, I planned every practice.")).toMatchObject([{ kind: "role", essayRole: "captain" }]);
    expect(conflicts("I was elected president of the debate club.")).toMatchObject([{ kind: "role", essayRole: "president" }]);
  });

  it("accepts a role that agrees with the list", () => {
    expect(conflicts("I founded the debate club.", [activity({ id: "a2", name: "Debate Club", role: "Co-founder and captain" })])).toEqual([]);
    expect(conflicts("As captain of the robotics club, I planned every practice.", [activity({ id: "a1", name: "Robotics Club", role: "Team lead" })])).toEqual([]);
    // No role in the list: nothing to compare.
    expect(conflicts("I founded the debate club.", [activity({ id: "a2", name: "Debate Club" })])).toEqual([]);
  });

  it("lists one conflict per essay, activity and kind", () => {
    expect(conflicts("For 3 years I loved the robotics club. After 4 years in the robotics club I still love it.")).toHaveLength(1);
  });
});

describe("mentionsItem", () => {
  it("finds an activity by its own words or its whole name", () => {
    expect(mentionsItem(["Our robotics club built a sorting arm."], "Robotics Club")).toBe(true);
    expect(mentionsItem(["I volunteer at the city library."], "Robotics Club")).toBe(false);
    expect(mentionsItem(["At MUN I learned to listen."], "MUN")).toBe(true);
    expect(mentionsItem(["I love my community."], "MUN")).toBe(false);
    expect(mentionsItem(["My summer at the Science Fair was long."], "Science Fair")).toBe(true);
  });
});

describe("storyLines (the AI part)", () => {
  const ref = (id: string, slot = 1): EssayRef => ({ id, partId: "p", kind: "short_answer", slot, numbered: true, title: null });
  const essays = { e1: ref("e1"), e2: ref("e2", 2) };

  it("turns the checked AI findings into lines: Fix, Check yourself, information", () => {
    const lines = storyLines(
      {
        contradictions: [{ id: "c1", essayId: "e1", quote: "raised $5,000", text: "The essay says $5,000. Your activity list says $500." }],
        sameStory: [{ id: "s1", essayIds: ["e1", "e2"], text: "Both short answers tell the same story." }],
        notMentioned: [{ id: "n1", item: "Research project", text: "Your research project is not in any essay. That can be fine." }],
      },
      essays,
      [],
    );
    expect(lines.map((l) => [l.code, l.status])).toEqual([["ai_contradiction", "fix"], ["ai_same_story", "check"], ["ai_not_mentioned", "check"]]);
    expect(lines[0].link).toEqual({ to: "essay", essayId: "e1", partId: "p", slot: 1 });
  });

  it("drops what code already found, unknown essays and a same story with one essay", () => {
    const code: CheckLine[] = [{ id: "x", section: "story", status: "fix", link: null, code: "story_years", essay: ref("e1"), quote: "3 years", claimed: 3, activity: "Robotics Club", startYear: 2025 }];
    const lines = storyLines(
      {
        contradictions: [{ id: "c1", essayId: "e1", quote: "3 years of robotics", text: "Three years." }, { id: "c2", essayId: "e9", quote: "x", text: "y" }],
        sameStory: [{ id: "s1", essayIds: ["e1", "e9"], text: "Same." }],
        notMentioned: [],
      },
      essays,
      code,
    );
    expect(lines).toEqual([]);
  });
});
