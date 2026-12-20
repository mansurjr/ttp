import { describe, expect, it } from "vitest";
import {
  announcesLookup, checkAdvisorAnswer, proseAnswer, checkProfileReport, findWrittenFacts, hasWrittenFacts, keepSeenIds,
  parseAdvisorAnswer, parseProfileReport, type AdvisorAnswer, type ProfileReport,
} from "./checks";

const MIT = "a92c77cc-7c8e-532b-8019-7f96bcd8ee2f";
const HKUST = "51826ba0-5d6a-5538-995b-36dbc58f89a7";
const OXFORD = "00000000-0000-4000-8000-000000000000";

describe("findWrittenFacts (spec 6.4 rule 3, 6.5)", () => {
  it.each([
    "Tuition is $66,720 a year.",
    "It costs US$ 92,760.",
    "Housing is HKD 21,000 to 51,000.",
    "Tuition is HK$260,000.",
    "The fee is 600 HKD.",
    "That is about 45,000 dollars.",
    "Your budget of 37,500,000 UZS is small.",
    "The gap is about $8k.",
    "It costs €12,000.",
    // Forms found in review: no symbol or code next to the number.
    "The gap is about 5,000 US dollars a year.",
    "Tuition is around 60,000 per year.",
    "It costs about 89k a year.",
    "That is fifty thousand dollars.",
    "Tuition is sixty thousand dollars a year.",
    "The budget is 37.5 million so'm.",
    "You face a gap of about 89,760 a year.",
    "That is 89,760 US dollars.",
    "Tuition is 66,720$ a year.",
    "Housing is about 1,500 for the whole stay.",
    "The total is 92760.",
  ])("finds money in %j", (text) => {
    expect(findWrittenFacts(text).map((f) => f.kind)).toContain("money");
  });

  it.each([
    "The deadline is 4 January 2027.",
    "Apply by January 4, 2027.",
    "Apply by 2027-01-04.",
    "It closes on 11 Feb.",
    "The priority round closed on the 25th of November.",
    "Apply before 05/01/2027.",
    "Applications open in February 2027.",
    "Apply by November first.",
    "The deadline is 1/4 or 11/1.",
    "Apply by 1/4.",
    "The deadline is the first of January.",
    "It closes on the twenty-first of March.",
    "It closes on May 15.",
  ])("finds a date in %j", (text) => {
    expect(findWrittenFacts(text).map((f) => f.kind)).toContain("date");
  });

  it.each([
    "MIT admits about 4.6% of students.",
    "Your chance is 10 percent.",
    "It covers 100% of need.",
    "Your chance is about five percent.",
    "MIT admits about four percent of students.",
    "It admits twenty-five per cent.",
  ])(
    "finds a percentage in %j",
    (text) => {
      expect(findWrittenFacts(text).map((f) => f.kind)).toContain("percent");
    },
  );

  it("finds a link", () => {
    expect(findWrittenFacts("See https://mitadmissions.org for more.").map((f) => f.kind)).toContain("link");
    expect(findWrittenFacts("See www.hkust.edu.hk.").map((f) => f.kind)).toContain("link");
  });

  it.each([
    "Your SAT 1350 is below the range. Your IELTS 6.5 meets the minimum.",
    "You have SAT 1480 and IELTS 7.5.",
    "Your GPA is 4.8 out of 5, and 92/100 is also fine.",
    "Your match score is 92 out of 100. Your money score is 41.",
    "I cannot give an admission chance or a percentage. MIT is Ambitious.",
    "You want to start in Fall 2027. You have 3 universities in your Matches.",
    "Ask for recommendation letters early. You may apply in several rounds.",
    "Check the costs on the card below.",
    // False positives found in review: "may" the verb, and a decimal score before it.
    "Your IELTS 7.5 may help you.",
    "With IELTS 6.5 may be enough.",
    "You may 2 options here.",
    "You may first check the card below.",
    // SAT ranges and years are not money; grades are not dates.
    "MIT's SAT range is 1520 to 1580, and your SAT is 1,480.",
    "A score of 1480 is above the range.",
    "You start in the 2027-28 academic year, class of 2031.",
    "Your GPA is 4/5.",
    "You spend 3 hours a week on robotics, 30 weeks a year.",
    "I cannot give an admission chance in percent or in words.",
  ])("allows scores, counts and plain words in %j", (text) => {
    expect(findWrittenFacts(text)).toEqual([]);
    expect(hasWrittenFacts(text)).toBe(false);
  });
});

describe("keepSeenIds (spec 6.5: every ID came from a tool result)", () => {
  it("drops IDs the tools never returned, and repeats", () => {
    const seen = new Set([MIT, HKUST]);
    expect(keepSeenIds([MIT, OXFORD, HKUST, MIT], seen)).toEqual({ kept: [MIT, HKUST], dropped: [OXFORD] });
  });
});

const answer = (over: Partial<AdvisorAnswer> = {}): AdvisorAnswer => ({
  message: "MIT is Ambitious because it is very selective.",
  university_ids: [MIT],
  warnings: [],
  follow_up_questions: [],
  suggested_tasks: [],
  ...over,
});

describe("parseAdvisorAnswer (spec 6.5 format)", () => {
  it("reads a valid answer and keeps at most 3 follow-up questions", () => {
    const raw = JSON.stringify(answer({ follow_up_questions: ["a?", "b?", "c?", "d?"] }));
    expect(parseAdvisorAnswer(raw)?.follow_up_questions).toEqual(["a?", "b?", "c?"]);
  });

  it("returns null for broken JSON or a wrong shape", () => {
    expect(parseAdvisorAnswer("{not json")).toBeNull();
    expect(parseAdvisorAnswer(JSON.stringify({ message: 5 }))).toBeNull();
    expect(parseAdvisorAnswer(null)).toBeNull();
  });

  it("reads JSON wrapped in a code fence", () => {
    expect(parseAdvisorAnswer("```json\n" + JSON.stringify(answer()) + "\n```")?.message).toContain("MIT");
  });

  it("reads the JSON object when a model writes a line before or after it", () => {
    expect(parseAdvisorAnswer("Here is the answer:\n```json\n" + JSON.stringify(answer()) + "\n```\nHope this helps.")?.message).toContain("MIT");
    expect(parseAdvisorAnswer("Sure. " + JSON.stringify(answer()))?.message).toContain("MIT");
  });

  it("still returns null when the text around it holds no valid answer", () => {
    expect(parseAdvisorAnswer("Let me check MIT first. {not json}")).toBeNull();
  });
});

describe("proseAnswer (a plain-text reply, used only when the JSON retry cannot help)", () => {
  it("uses the text as the message and the universities the tools looked at one by one as cards", () => {
    expect(proseAnswer("I cannot give an admission chance.\n- MIT is Ambitious for you.", [MIT, HKUST])).toEqual({
      message: "I cannot give an admission chance.\n- MIT is Ambitious for you.",
      university_ids: [MIT, HKUST],
      warnings: [],
      follow_up_questions: [],
      suggested_tasks: [],
    });
  });

  it("removes bold marks and headings, because the chat shows plain text", () => {
    expect(proseAnswer("## About MIT\n**MIT** is Ambitious.", [])?.message).toBe("About MIT\nMIT is Ambitious.");
  });

  it("keeps at most 5 cards", () => {
    expect(proseAnswer("Five fits.", ["a", "b", "c", "d", "e", "f"])?.university_ids).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("is null for an empty reply or one with JSON in it (broken JSON gets the format retry)", () => {
    expect(proseAnswer("   ", [])).toBeNull();
    expect(proseAnswer(null, [])).toBeNull();
    expect(proseAnswer('{"message": "cut off', [])).toBeNull();
  });
});

describe("announcesLookup (a reply that only says what the model will do next)", () => {
  it.each([
    "MIT is in our checked data. Let me pull up your result for it.",
    "Let me check MIT first.",
    "I will look up your funding results now.",
    "I'll check the costs for you.",
    "One moment, I am going to search your matches.",
  ])("finds the announcement in %j", (message) => {
    expect(announcesLookup(answer({ message, university_ids: [] }))).toBe(true);
  });

  it.each([
    "I cannot give an admission chance. MIT is Ambitious for you because it is very selective. See the card below.",
    "Let me explain: the match score shows fit, not a chance of admission. MIT is Ambitious.",
    "You can check the costs on the card below.",
    "",
  ])("leaves a real answer alone: %j", (message) => {
    expect(announcesLookup(answer({ message, university_ids: [] }))).toBe(false);
  });

  it("still finds it when cards come with it, and leaves an answer with tasks alone", () => {
    expect(announcesLookup(answer({ message: "Let me check MIT first." }))).toBe(true);
    expect(announcesLookup(answer({ message: "Let me check MIT first.", university_ids: [], suggested_tasks: [{ title: "t", description: "", university_id: null, due_date: null }] }))).toBe(false);
  });

  it("leaves a long answer alone even when it says what to look at next", () => {
    const long = "MIT is Ambitious for you. It is very selective, and your funding need is high. ".repeat(4) + "Let me know if I should check HKUST too.";
    expect(announcesLookup(answer({ message: long, university_ids: [] }))).toBe(false);
  });
});

describe("checkAdvisorAnswer (spec 6.5 server checks)", () => {
  const LETTERS = { university_id: HKUST, title: "Ask for recommendation letters for HKUST", description: "Ask a teacher who knows you well.", due_date: "2026-11-15" };
  const SUBMIT = { university_id: HKUST, title: "Submit your HKUST application", description: "Check the time on the official page.", due_date: "2027-01-14" };
  const ctx = { seenIds: new Set([MIT, HKUST]), proposals: [LETTERS, SUBMIT] };

  it("removes university IDs that did not come from a tool", () => {
    const result = checkAdvisorAnswer(answer({ university_ids: [MIT, OXFORD] }), ctx);
    expect(result.answer.university_ids).toEqual([MIT]);
    expect(result.droppedIds).toEqual([OXFORD]);
  });

  it("flags a message with a price, a date or a percentage", () => {
    expect(checkAdvisorAnswer(answer({ message: "MIT costs $92,760." }), ctx).messageHasFacts).toBe(true);
    expect(checkAdvisorAnswer(answer({ message: "Apply by 4 January 2027." }), ctx).messageHasFacts).toBe(true);
    expect(checkAdvisorAnswer(answer({ message: "Your chance is 5%." }), ctx).messageHasFacts).toBe(true);
    expect(checkAdvisorAnswer(answer(), ctx).messageHasFacts).toBe(false);
  });

  it("drops warnings and follow-up questions that write facts", () => {
    const result = checkAdvisorAnswer(answer({ warnings: ["Early Decision is binding.", "Tuition is $66,720."], follow_up_questions: ["Is it due on 4 January?", "Why is MIT Ambitious?"] }), ctx);
    expect(result.answer.warnings).toEqual(["Early Decision is binding."]);
    expect(result.answer.follow_up_questions).toEqual(["Why is MIT Ambitious?"]);
  });

  it("keeps only tasks made by suggest_tasks, with the title and date from code (spec F10)", () => {
    const result = checkAdvisorAnswer(answer({
      suggested_tasks: [
        { title: "ask for recommendation letters for HKUST ", description: "Ask one teacher who knows you well.", university_id: HKUST, due_date: "2026-11-15" },
        { title: "Apply to Oxford", description: "Start the form.", university_id: OXFORD, due_date: null },
        { title: "Write your statement", description: "Start a first draft.", university_id: HKUST, due_date: "2027-01-01" },
      ],
    }), ctx);
    expect(result.answer.suggested_tasks).toEqual([
      { title: LETTERS.title, description: "Ask one teacher who knows you well.", university_id: HKUST, due_date: LETTERS.due_date },
    ]);
  });

  it("puts back the code date when the AI swaps the dates of two tasks", () => {
    const result = checkAdvisorAnswer(answer({
      suggested_tasks: [
        { title: LETTERS.title, description: "Ask early.", university_id: HKUST, due_date: SUBMIT.due_date },
        { title: SUBMIT.title, description: "Submit early.", university_id: HKUST, due_date: LETTERS.due_date },
      ],
    }), ctx);
    expect(result.answer.suggested_tasks.map((t) => [t.title, t.due_date])).toEqual([[LETTERS.title, LETTERS.due_date], [SUBMIT.title, SUBMIT.due_date]]);
  });

  it("drops an invented task even with a real university and a real code date", () => {
    const result = checkAdvisorAnswer(answer({
      suggested_tasks: [{ title: "Book a campus visit to HKUST", description: "Plan a visit.", university_id: HKUST, due_date: SUBMIT.due_date }],
    }), ctx);
    expect(result.answer.suggested_tasks).toEqual([]);
  });

  it("drops every task when suggest_tasks was not called", () => {
    const result = checkAdvisorAnswer(answer({ suggested_tasks: [{ ...LETTERS }] }), { seenIds: ctx.seenIds, proposals: [] });
    expect(result.answer.suggested_tasks).toEqual([]);
  });

  it("uses the code description when the AI description writes facts, and keeps each proposal once", () => {
    const result = checkAdvisorAnswer(answer({
      suggested_tasks: [
        { title: SUBMIT.title, description: "Pay the $600 fee first.", university_id: HKUST, due_date: null },
        { title: SUBMIT.title, description: "Again.", university_id: HKUST, due_date: null },
      ],
    }), ctx);
    expect(result.answer.suggested_tasks).toEqual([{ ...SUBMIT }]);
  });

  it("does not change its input", () => {
    const input = answer({ university_ids: [MIT, OXFORD] });
    checkAdvisorAnswer(input, ctx);
    expect(input.university_ids).toEqual([MIT, OXFORD]);
  });
});

const report = (over: Partial<ProfileReport> = {}): ProfileReport => ({
  summary: "You are a computer science student from Uzbekistan with strong scores.",
  strengths: [
    { text: "Your SAT is strong.", based_on: "sat", type: "fact" },
    { text: "Your IELTS is high.", based_on: "ielts", type: "fact" },
  ],
  improvements: [{ text: "Add more activities.", based_on: "activities", type: "opinion" }],
  money_note: "Funding matters a lot for you.",
  missing_information: ["Your school name"],
  next_steps: ["Open your Matches.", "Check funding.", "Plan your essays."],
  ...over,
});

describe("parseProfileReport (spec 6.5 format)", () => {
  it("reads a valid report", () => {
    expect(parseProfileReport(JSON.stringify(report()))?.strengths).toHaveLength(2);
  });
  it("returns null for a wrong shape", () => {
    expect(parseProfileReport(JSON.stringify({ summary: "x" }))).toBeNull();
    expect(parseProfileReport(JSON.stringify(report({ strengths: [{ text: "x", based_on: "sat", type: "guess" as "fact" }] })))).toBeNull();
  });
});

describe("checkProfileReport (spec F8, 6.5)", () => {
  const fallbackSteps = ["Open your Matches.", "Open a Cost X-Ray.", "Add your activities."];

  it("removes points based on a field the student did not fill in (IELTS deleted)", () => {
    const result = checkProfileReport(report(), { filled: new Set(["sat", "major", "budget"]), missing: ["IELTS or TOEFL score"], fallbackSteps });
    expect(result.report.strengths.map((s) => s.based_on)).toEqual(["sat"]);
    expect(result.report.improvements).toEqual([]);
  });

  it("lists missing information from code, not from the AI", () => {
    const result = checkProfileReport(report(), { filled: new Set(["sat"]), missing: ["IELTS or TOEFL score"], fallbackSteps });
    expect(result.report.missing_information).toEqual(["IELTS or TOEFL score"]);
  });

  it("always returns exactly 3 next steps", () => {
    const short = checkProfileReport(report({ next_steps: ["Check funding."] }), { filled: new Set(), missing: [], fallbackSteps });
    expect(short.report.next_steps).toEqual(["Check funding.", "Open your Matches.", "Open a Cost X-Ray."]);
    const long = checkProfileReport(report({ next_steps: ["a", "b", "c", "d"] }), { filled: new Set(), missing: [], fallbackSteps });
    expect(long.report.next_steps).toEqual(["a", "b", "c"]);
  });

  it("drops points that write prices, dates or percentages, and flags the summary", () => {
    const result = checkProfileReport(
      report({
        summary: "Your budget is $3,000.",
        strengths: [{ text: "Your SAT is in the top 1%.", based_on: "sat", type: "fact" }],
        next_steps: ["Apply by 4 January 2027.", "Check funding.", "Plan your essays."],
      }),
      { filled: new Set(["sat"]), missing: [], fallbackSteps },
    );
    expect(result.textHasFacts).toBe(true);
    expect(result.report.strengths).toEqual([]);
    expect(result.report.next_steps).toEqual(["Check funding.", "Plan your essays.", "Open your Matches."]);
  });
});

describe("checkProfileReport: fact or opinion (spec 6.4 rule 5, F8)", () => {
  const ctx = { filled: new Set(["sat", "gpa", "school", "ielts"]), missing: [], fallbackSteps: ["a", "b", "c"] };
  const typeOf = (text: string, based_on = "sat") =>
    checkProfileReport(report({ strengths: [{ text, based_on, type: "fact" }] }), ctx).report.strengths[0]?.type;

  it.each([
    "Your SAT score of 1480 is a strong result for top universities.",
    "Your GPA of 4.8 out of 5 is very high and shows strong academic work.",
    "Your IELTS 7.5 is good for most universities.",
    "Your SAT fits the range of HKUST well.",
    "Your scores are competitive.",
  ])("marks a judgment written as a fact as an opinion: %j", (text) => {
    expect(typeOf(text)).toBe("opinion");
  });

  it.each(["You have SAT 1480.", "Your GPA is 4.8 out of 5.", "You study at a high school in Uzbekistan."])(
    "keeps a plain restatement of the profile as a fact: %j",
    (text) => {
      expect(typeOf(text, text.includes("school") ? "school" : "sat")).toBe("fact");
    },
  );

  it("never turns an opinion into a fact", () => {
    const result = checkProfileReport(report({ strengths: [{ text: "You have SAT 1480.", based_on: "sat", type: "opinion" }] }), ctx);
    expect(result.report.strengths[0].type).toBe("opinion");
  });

  it("drops bogus English retake advice when the student's score meets all published minimums (e.g. TOEFL 5 on 1-6 scale)", () => {
    const toeflCtx = { filled: new Set(["toefl", "sat"]), missing: [], fallbackSteps: ["a", "b", "c"], englishMeetsAllPublished: true };
    const result = checkProfileReport(
      report({
        improvements: [
          { text: "Consider retaking TOEFL because 5 is too low to meet university minimums.", based_on: "toefl", type: "opinion" },
          { text: "Add extracurricular projects linked to your major.", based_on: "sat", type: "opinion" },
        ],
      }),
      toeflCtx,
    );
    expect(result.report.improvements).toHaveLength(1);
    expect(result.report.improvements[0].based_on).toBe("sat");
  });
});
