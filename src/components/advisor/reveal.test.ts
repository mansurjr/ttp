import { describe, expect, it } from "vitest";
import { answerTimeline, WORD_MS } from "./reveal";
import type { AdvisorAnswerView, AdvisorCardView } from "./types";

const answer: AdvisorAnswerView = {
  message: "Check these.\n- Ask about aid.\n- Compare costs.",
  warnings: [],
  cards: [],
  tasks: [],
  followUps: [],
  savedExample: false,
};

const card: AdvisorCardView = {
  id: "one", slug: "one", name: "One", city: null, country: "Canada",
  list: "match", level: "target", lowData: false, matchScore: 72,
  gapToday: null, costsComplete: false, tuitionWaived: false, nextDeadline: null,
};

describe("advisor response reveal", () => {
  it("grows by whole words, keeps list markers with the first item and restores the original answer", () => {
    const timeline = answerTimeline(answer);
    expect(timeline.at(0).message).toBe("Check ");
    expect(timeline.at(2 * WORD_MS).message).toBe("Check these.\n- Ask ");
    expect(timeline.at(timeline.duration)).toBe(answer);
  });

  it("stages warnings, each card, tasks and follow-up actions after the message", () => {
    const full = {
      ...answer,
      warnings: ["Verify your program."],
      cards: [card, { ...card, id: "two" }],
      tasks: [{ title: "Ask", description: "", universityId: null, universityName: null, dueDate: null, urgent: false }],
      followUps: ["How do I apply?"],
    };
    const timeline = answerTimeline(full);
    const phases = new Set<string>();
    for (let ms = 0; ms <= timeline.duration; ms += 10) {
      const view = timeline.at(ms);
      if (view.message !== full.message) expect(view.warnings).toHaveLength(0);
      phases.add([view.warnings, view.cards, view.tasks, view.followUps].map((items) => items.length).join(","));
    }
    expect([...phases]).toEqual(["0,0,0,0", "1,0,0,0", "1,1,0,0", "1,2,0,0", "1,2,1,0", "1,2,1,1"]);
  });

  it("never invents text when checks removed the message", () => {
    const timeline = answerTimeline({ ...answer, message: null, cards: [card] });
    expect(timeline.at(0).message).toBeNull();
    expect(timeline.at(timeline.duration).cards).toEqual([card]);
  });

  it("groups long messages to keep the reveal short", () => {
    const long = { ...answer, message: "Look at this program. ".repeat(200) };
    const timeline = answerTimeline(long);
    expect(timeline.at(0).message?.length).toBeLessThan(long.message.length);
    expect(timeline.duration).toBeLessThan(3500);
    expect(timeline.at(3500)).toBe(long);
  });
});
