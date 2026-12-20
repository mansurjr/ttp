import { describe, expect, it } from "vitest";
import { checkLineText } from "@/content/application-check";
import { applicationCheck, lineCounts, type ApplicationCheckInput, type CheckEssay, type CheckLine } from "./application-check";
import { buildNameIndex } from "./essay-names";
import type { DeadlineRow, PartRow } from "./evaluate";

const part = (p: Partial<PartRow> & Pick<PartRow, "id" | "part">): PartRow => ({ university_id: "u", status: "required", count: null, limit_value: null, limit_unit: null, required_topics: null, source_id: null, ...p });
const deadline = (d: Partial<DeadlineRow> & Pick<DeadlineRow, "date">): DeadlineRow => ({ id: `d-${d.date}`, university_id: "u", entry_year: 2027, round: "regular", kind: "application", year_confirmed: true, time: null, timezone: null, source_id: null, ...d });

// The data of spec 5.6 (checked 18 December 2026).
const MBZUAI = {
  id: "u-mbzuai", slug: "mbzuai", name: "Mohamed bin Zayed University of Artificial Intelligence (MBZUAI)", countryCode: "AE",
  parts: [
    part({ id: "p-ps", part: "personal_statement", required_topics: ["passion for AI", "effect on society", "career plans"] }),
    part({ id: "p-res", part: "resume" }),
    part({ id: "p-ach", part: "achievements" }),
    part({ id: "p-port", part: "portfolio", status: "recommended" }),
    part({ id: "p-rec", part: "recommendation", status: "recommended", count: 2 }),
    part({ id: "p-exam", part: "exam" }),
  ],
  deadlines: [deadline({ date: "2027-01-01" })],
  sources: {},
};
const MBZUAI_TESTS = [
  { type: "ielts", policy: "required", minimum: 6.5 },
  { type: "toefl_ibt_legacy", policy: "required", minimum: 90 },
  { type: "toefl_ibt_2026", policy: "required", minimum: 4.5 },
  { type: "own_exam", policy: "required", minimum: null },
];
const NYUAD = {
  id: "u-nyuad", slug: "nyu-abu-dhabi", name: "NYU Abu Dhabi", countryCode: "AE",
  parts: [part({ id: "p-ca", part: "personal_statement", limit_value: 650, limit_unit: "words" }), part({ id: "p-nyu", part: "supplemental", status: "optional", limit_value: 250, limit_unit: "words" })],
  deadlines: [deadline({ date: "2027-01-05", time: "23:59:00", timezone: "America/New_York" })],
  sources: {},
};
const MIT = {
  id: "u-mit", slug: "mit", name: "Massachusetts Institute of Technology", countryCode: "US",
  parts: [part({ id: "p-sa", part: "short_answers" }), part({ id: "p-mrec", part: "recommendation", count: 2 }), part({ id: "p-mport", part: "portfolio", status: "optional" })],
  deadlines: [],
  sources: {},
};
const HKUST = { id: "u-hkust", name: "The Hong Kong University of Science and Technology (HKUST)" };
const names = buildNameIndex([{ id: MBZUAI.id, name: MBZUAI.name }, { id: NYUAD.id, name: NYUAD.name }, HKUST]);
const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");

const essay = (e: Partial<CheckEssay> & Pick<CheckEssay, "id" | "texts">): CheckEssay => ({
  universityId: MBZUAI.id, partId: "p-ps", slot: 1, kind: "personal_statement", focus: "other", title: null, limitValue: null, limitUnit: null,
  status: "draft", updatedAt: "2026-12-19T10:00:00Z", latest: { number: 1, wordCount: 0, charCount: 0, savedAt: "2026-12-19T10:00:00Z" }, topics: null, ...e,
});

function check(overrides: Partial<ApplicationCheckInput> = {}): CheckLine[] {
  return applicationCheck({
    university: MBZUAI, requirements: MBZUAI_TESTS, essays: [], tests: { ielts: 7.5 }, activities: [], letterTasks: [], names,
    entryYear: 2027, today: "2026-12-20", ...overrides,
  }).lines;
}
const line = (lines: CheckLine[], id: string) => lines.find((l) => l.id === id);
const texts = (lines: CheckLine[], section: CheckLine["section"]) => lines.filter((l) => l.section === section).map((l) => [l.status, checkLineText(l)]);

describe("What you must send (spec 2.6 Part 4)", () => {
  it("lists every part of MBZUAI: the missing statement is Fix, parts code cannot see are Check yourself", () => {
    expect(texts(check(), "parts")).toEqual([
      ["fix", "Personal statement: missing."],
      ["check", "Resume: required. Check that it is ready and up to date."],
      ["check", "Achievements: required. Check that your awards, competitions and leadership roles are listed."],
      ["check", "Portfolio: recommended. Check that your project links work."],
      ["check", "Recommendation letters (recommended): not requested yet. The university asks for 2. Ask your teachers early."],
      ["check", "Exam: required. Check the date and how to sign up on the official page."],
    ]);
  });

  it("is Ready only for an essay the student marked Final", () => {
    const final = check({ essays: [essay({ id: "e1", status: "final", texts: ["My statement."] })] });
    expect(line(final, "part:p-ps:1")).toMatchObject({ status: "ready" });
    expect(checkLineText(line(final, "part:p-ps:1")!)).toBe("Personal statement: marked Final.");
    const draft = check({ essays: [essay({ id: "e1", status: "checked", texts: ["My statement."] })] });
    expect(checkLineText(line(draft, "part:p-ps:1")!)).toBe("Personal statement: checked, but not marked Final yet.");
    expect(line(draft, "part:p-ps:1")?.link).toEqual({ to: "essay", essayId: "e1", partId: "p-ps", slot: 1 });
  });

  it("asks the student to check how many short answers MIT wants when the count is not published", () => {
    const lines = check({ university: MIT, requirements: [] });
    expect(texts(lines, "parts").slice(0, 2)).toEqual([
      ["check", "Short answers: how many the university asks for is Not confirmed. Check your application. You have started 0."],
      ["fix", "Short answer: missing."],
    ]);
    expect(line(lines, "part:p-sa:1")?.link).toEqual({ to: "essay", essayId: null, partId: "p-sa", slot: 1 });
  });

  it("says Not confirmed when we have no checked parts for the university", () => {
    const unchecked = { ...MIT, parts: [] };
    expect(texts(check({ university: unchecked, requirements: [] }), "parts")).toEqual([["check", "What this university asks you to send: Not confirmed. Check the official page."]]);
  });

  it("counts recommendation letters as requested only when the roadmap task is done", () => {
    const open = check({ university: MIT, requirements: [], letterTasks: [{ status: "not_started", dueDate: "2026-11-16" }] });
    expect(checkLineText(line(open, "part:p-mrec")!)).toBe("Recommendation letters: on your roadmap, not done yet (due 16 November 2026). The university asks for 2.");
    const done = check({ university: MIT, requirements: [], letterTasks: [{ status: "done", dueDate: null }] });
    expect(line(done, "part:p-mrec")).toMatchObject({ status: "ready" });
  });
});

describe("Essays: limits, names, topics", () => {
  it("says how many words are over the limit (spec: \"Short answer 2 is 14 words over the limit\")", () => {
    const lines = check({ university: NYUAD, requirements: [], essays: [essay({ id: "e1", universityId: NYUAD.id, partId: "p-ca", texts: [words(702)] })] });
    expect(line(lines, "limit:e1")).toMatchObject({ status: "fix", over: 52 });
    expect(checkLineText(line(lines, "limit:e1")!)).toBe("Personal statement is 52 words over the limit of 650.");
  });

  it("is Ready inside the limit and asks for a limit that is not published", () => {
    const ok = check({ university: NYUAD, requirements: [], essays: [essay({ id: "e1", universityId: NYUAD.id, partId: "p-ca", texts: [words(612)] })] });
    expect(checkLineText(line(ok, "limit:e1")!)).toBe("Personal statement: 612 of 650 words.");
    const unknown = check({ essays: [essay({ id: "e1", texts: [words(480)] })] });
    expect(line(unknown, "limit:e1")).toMatchObject({ status: "check" });
    expect(checkLineText(line(unknown, "limit:e1")!)).toBe("Personal statement: 480 words. The limit is Not confirmed. Enter the limit you see in your application.");
  });

  it("finds another university's name (spec: \"Your HKUST statement names NYU Abu Dhabi\")", () => {
    const lines = check({ university: NYUAD, requirements: [], essays: [essay({ id: "e1", universityId: NYUAD.id, partId: "p-ca", texts: ["I want to study at HKUST because of its labs."] })] });
    expect(line(lines, "names:e1")).toMatchObject({ status: "check", names: ["HKUST"] });
    expect(checkLineText(line(lines, "names:e1")!)).toBe("Personal statement names HKUST. This application is for NYU Abu Dhabi.");
  });

  it("says when no other university is named", () => {
    const lines = check({ essays: [essay({ id: "e1", texts: ["MBZUAI is where I want to learn."] })] });
    expect(line(lines, "names:e1")).toMatchObject({ status: "ready", names: [] });
    expect(checkLineText(line(lines, "names:e1")!)).toBe("Personal statement: no other university is named.");
  });

  it("shows required topics from the saved essay check (spec: \"career plans are not covered\")", () => {
    const topics = [{ topic: "passion for AI", status: "covered" as const }, { topic: "effect on society", status: "partly" as const }, { topic: "career plans", status: "missing" as const }];
    const lines = check({ essays: [essay({ id: "e1", texts: ["My statement."], topics })] });
    expect(texts(lines, "essays").filter(([, t]) => t.includes("cover"))).toEqual([
      ["ready", "Personal statement covers passion for AI."],
      ["check", "Personal statement covers effect on society only in part."],
      ["fix", "Personal statement does not cover career plans."],
    ]);
  });

  it("asks for Check my essay when the latest version was not checked", () => {
    const lines = check({ essays: [essay({ id: "e1", texts: ["My statement."] })] });
    expect(line(lines, "topics:e1")).toMatchObject({ status: "check", topics: ["passion for AI", "effect on society", "career plans"] });
    expect(checkLineText(line(lines, "topics:e1")!)).toBe(
      "Personal statement must cover passion for AI, effect on society and career plans. Press Check my essay on the essay page to see what is covered.",
    );
  });

  it("checks the UCAS rules for a UK statement", () => {
    const uk = { id: "u-uk", slug: "uk", name: "University College London", countryCode: "GB", parts: [part({ id: "p-uk", part: "personal_statement" })], deadlines: [], sources: {} };
    const lines = check({ university: uk, requirements: [], essays: [essay({ id: "e1", universityId: "u-uk", partId: "p-uk", kind: "ucas", texts: ["a".repeat(400), "b".repeat(300), "I would love to study at HKUST. " + "c".repeat(400)] })] });
    expect(checkLineText(line(lines, "ucas:e1:2")!)).toBe("UCAS personal statement: answer 2 has 300 characters. The minimum is 350.");
    expect(line(lines, "names:e1")).toMatchObject({ status: "fix", ucas: true });
    expect(checkLineText(line(lines, "limit:e1")!)).toBe("UCAS personal statement: 1,132 of 4,000 characters in total.");
  });
});

describe("Tests (spec: \"IELTS 6.5 is needed. You have 7.5.\")", () => {
  it("is Ready when the score meets the minimum", () => {
    expect(texts(check(), "tests")).toEqual([["ready", "IELTS 6.5 is needed. You have 7.5."]]);
  });

  it("is Fix below the minimum, or with no English score yet", () => {
    expect(texts(check({ tests: { ielts: 6 } }), "tests")).toEqual([["fix", "IELTS 6.5 is needed. You have 6.0."]]);
    expect(texts(check({ tests: {} }), "tests")).toEqual([["fix", "IELTS 6.5 is needed. You have not added a score yet."]]);
  });

  it("accepts any one of the listed English tests", () => {
    expect(texts(check({ tests: { toefl: { score: 95, scale: "0-120" } } }), "tests")).toEqual([["ready", "TOEFL iBT 90 is needed. You have 95."]]);
    expect(texts(check({ tests: { duolingo: 125 } }), "tests")).toEqual([
      ["check", "IELTS 6.5 is needed. Your English score is for another test or scale. Check that the university accepts it."],
    ]);
  });

  it("says Not confirmed when the minimum is not published (HKUST)", () => {
    expect(texts(check({ requirements: [{ type: "ielts", policy: "required", minimum: null }], tests: { ielts: 7 } }), "tests")).toEqual([
      ["check", "IELTS is needed. The minimum is Not confirmed. You have 7.0."],
    ]);
  });

  it("checks the SAT against a published minimum (KFUPM 1350)", () => {
    const sat = [{ type: "sat_total", policy: "required", minimum: 1350 }];
    expect(texts(check({ requirements: sat, tests: { sat: 1400 } }), "tests")).toEqual([["ready", "SAT 1350 is needed. You have 1400."]]);
    expect(texts(check({ requirements: sat, tests: {} }), "tests")).toEqual([["fix", "SAT 1350 is needed. You have not added a score yet."]]);
    expect(texts(check({ requirements: [{ type: "sat_total", policy: "optional", minimum: null }], tests: {} }), "tests")).toEqual([["ready", "SAT is optional."]]);
  });

  it("never reads missing test rules as \"no tests needed\"", () => {
    expect(texts(check({ university: MIT, requirements: [] }), "tests")).toEqual([["check", "Test rules for this university: Not confirmed. Check the official page."]]);
  });
});

describe("One story, code part", () => {
  const robotics = { id: "a1", name: "Robotics Club", role: "Member", startDate: "2025-09-01", endDate: null };

  it("finds the planted contradiction between an essay and the activity list (Done when 12)", () => {
    const lines = check({ essays: [essay({ id: "e1", texts: ["I have spent 3 years building robots in our robotics club."] })], activities: [robotics] });
    expect(texts(lines, "story")).toEqual([["fix", "Personal statement says \"3 years\", but Robotics Club starts in 2025 in your activity list."]]);
  });

  it("says when the years and roles agree, and when there is nothing to compare", () => {
    const clear = check({ essays: [essay({ id: "e1", texts: ["I joined our robotics club last year."] })], activities: [robotics] });
    expect(texts(clear, "story")).toEqual([["ready", "The years and roles we can read in your essays match your activity list."]]);
    expect(texts(check({ essays: [essay({ id: "e1", texts: ["My statement."] })] }), "story")).toEqual([["check", "Your activity list is empty, so the check cannot compare it with your essays."]]);
    expect(texts(check(), "story")).toEqual([["check", "Save an essay first. Then the check can compare your essays with your activity list."]]);
  });
});

describe("Deadline", () => {
  it("counts the days left (spec: \"12 days left\")", () => {
    const lines = check();
    expect(texts(lines, "deadline")).toEqual([["ready", "12 days left. Regular deadline: 1 January 2027. Check the time on the official page."]]);
  });

  it("shows a published time, and asks to check a near or last-cycle date", () => {
    expect(texts(check({ university: NYUAD, requirements: [] }), "deadline")[0][1]).toBe("16 days left. Regular deadline: 5 January 2027, 23:59 New York time.");
    expect(line(check({ today: "2026-12-28" }), "deadline")).toMatchObject({ status: "check", daysLeft: 4 });
    const lastCycle = { ...MBZUAI, deadlines: [deadline({ date: "2027-01-01", year_confirmed: false })] };
    expect(checkLineText(line(check({ university: lastCycle }), "deadline")!)).toContain("This date is from the last cycle.");
  });

  it("says Not confirmed without a date, and when the deadline has passed", () => {
    expect(texts(check({ university: MIT, requirements: [] }), "deadline")).toEqual([["check", "Deadline: Not confirmed. Check the official page."]]);
    expect(texts(check({ today: "2027-01-02" }), "deadline")).toEqual([["check", "The deadline for 2027 entry has passed (1 January 2027)."]]);
  });
});

describe("lineCounts", () => {
  it("counts Ready, Fix and Check yourself", () => {
    const counts = lineCounts(check());
    expect(counts).toEqual({ fix: 1, check: 6, ready: 2 });
  });

  it("never writes an admission chance", () => {
    const all = check({ essays: [essay({ id: "e1", texts: ["I have spent 3 years in our robotics club."] })] }).map(checkLineText).join(" ");
    expect(all).not.toMatch(/chance|probability|odds|likely|admit/i);
  });
});
