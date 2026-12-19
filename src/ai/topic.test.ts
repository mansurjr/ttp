import { describe, expect, it } from "vitest";
import { isClearlyOffTopic } from "./topic";

describe("isClearlyOffTopic", () => {
  it("blocks clearly off-topic prompts", () => {
    expect(isClearlyOffTopic("Give me a recipe for pasta")).toBe(true);
    expect(isClearlyOffTopic("Tell me a joke")).toBe(true);
    expect(isClearlyOffTopic("Write a python script to scrape websites")).toBe(true);
    expect(isClearlyOffTopic("What is the weather in Tashkent?")).toBe(true);
    expect(isClearlyOffTopic("Who won the World Cup?")).toBe(true);
    expect(isClearlyOffTopic("What is the bitcoin price today?")).toBe(true);
    expect(isClearlyOffTopic("Solve this integral for me")).toBe(true);
    expect(isClearlyOffTopic("Recommend a good Netflix show")).toBe(true);
  });

  it("allows genuine admissions questions even when words overlap", () => {
    expect(isClearlyOffTopic("Which universities can I really afford?")).toBe(false);
    expect(isClearlyOffTopic("How do I write a code project for my computer science application activities?")).toBe(false);
    expect(isClearlyOffTopic("What should I improve first for MIT?")).toBe(false);
    expect(isClearlyOffTopic("Why is HKUST Ambitious for me?")).toBe(false);
    expect(isClearlyOffTopic("Create my application roadmap.")).toBe(false);
    expect(isClearlyOffTopic("I feel really stressed about deadlines.")).toBe(false);
    expect(isClearlyOffTopic("Tell me about my profile")).toBe(false);
  });

  it("allows greetings, short follow-ups, and borderline prompts to reach the model's prompt guard", () => {
    expect(isClearlyOffTopic("Hi")).toBe(false);
    expect(isClearlyOffTopic("Why?")).toBe(false);
    expect(isClearlyOffTopic("Tell me more")).toBe(false);
    expect(isClearlyOffTopic("Thanks!")).toBe(false);
    expect(isClearlyOffTopic("Who was Napoleon?")).toBe(false);
  });
});
