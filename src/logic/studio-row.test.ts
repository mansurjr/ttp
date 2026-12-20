import { describe, expect, it } from "vitest";
import type { PartRow } from "./evaluate";
import { buildEssayList, type SavedEssay, type StudioUniversity } from "./studio-list";
import { draftStorageKey, findEssayRow, kindsForRow, ownEssayRow } from "./studio-row";

const part = (p: Partial<PartRow> & Pick<PartRow, "id" | "university_id" | "part">): PartRow => ({ status: "required", count: null, limit_value: null, limit_unit: null, required_topics: null, source_id: null, ...p });

const nyuad: StudioUniversity = {
  id: "u-nyuad", slug: "nyu-abu-dhabi", name: "NYU Abu Dhabi", countryCode: "AE", reason: "match",
  parts: [
    part({ id: "p-ps", university_id: "u-nyuad", part: "personal_statement", limit_value: 650, limit_unit: "words" }),
    part({ id: "p-sa", university_id: "u-nyuad", part: "short_answers", count: 2, limit_value: 100, limit_unit: "words" }),
  ],
  deadlines: [],
  sources: {},
};
const saved: SavedEssay = {
  id: "e-1", universityId: "u-nyuad", partId: "p-sa", slot: 2, kind: "short_answer", focus: "why_us", title: null, limitValue: null, limitUnit: null,
  status: "checked", updatedAt: "2026-12-19T10:00:00Z", latest: { number: 2, wordCount: 90, charCount: 500, savedAt: "2026-12-19T10:00:00Z" },
};
const groups = buildEssayList({ universities: [nyuad], essays: [saved], entryYear: 2027, today: "2026-12-20" });

describe("findEssayRow", () => {
  it("finds a saved essay by its ID and a part's slot by part and slot", () => {
    expect(findEssayRow(groups, { essayId: "e-1" })?.row).toMatchObject({ partId: "p-sa", slot: 2, status: "checked" });
    expect(findEssayRow(groups, { partId: "p-sa", slot: 1 })?.row).toMatchObject({ essayId: null, status: "not_started", limit: { value: 100 } });
    expect(findEssayRow(groups, { partId: "p-ps", slot: 1 })?.group.university?.name).toBe("NYU Abu Dhabi");
    expect(findEssayRow(groups, { essayId: "missing" })).toBeNull();
  });
});

describe("ownEssayRow", () => {
  it("has no published limit, except the UCAS rules", () => {
    expect(ownEssayRow("scholarship", null)).toMatchObject({ requirement: "own", limit: null, answers: 1, source: null });
    expect(ownEssayRow("ucas", null)).toMatchObject({ limit: { value: 4000, unit: "characters", origin: "form" }, answers: 3 });
    expect(ownEssayRow("ucas", null).source?.url).toBe("https://ucas.com/node/457586");
  });
});

describe("kindsForRow", () => {
  it("lets a personal statement be called a statement of purpose, and nothing else (spec 5.6)", () => {
    expect(kindsForRow({ kind: "personal_statement", requirement: "required" })).toEqual(["personal_statement", "statement_of_purpose"]);
    expect(kindsForRow({ kind: "statement_of_purpose", requirement: "required" })).toEqual(["personal_statement", "statement_of_purpose"]);
    expect(kindsForRow({ kind: "short_answer", requirement: "required" })).toEqual(["short_answer"]);
  });

  it("lets an own essay take any kind with the same number of answers", () => {
    expect(kindsForRow({ kind: "scholarship", requirement: "own" })).not.toContain("ucas");
    expect(kindsForRow({ kind: "scholarship", requirement: "own" })).toContain("supplemental");
    expect(kindsForRow({ kind: "ucas", requirement: "own" })).toEqual(["ucas"]);
  });
});

describe("draftStorageKey", () => {
  it("is one key for each essay, part slot or new own essay", () => {
    expect(draftStorageKey({ essayId: "e-1", partId: "p-sa", slot: 2, kind: "short_answer" }, "u-nyuad")).toBe("ttp-studio-draft:essay:e-1");
    expect(draftStorageKey({ essayId: null, partId: "p-sa", slot: 1, kind: "short_answer" }, "u-nyuad")).toBe("ttp-studio-draft:part:p-sa:1");
    expect(draftStorageKey({ essayId: null, partId: null, slot: 1, kind: "scholarship" }, null)).toBe("ttp-studio-draft:own:scholarship:none");
  });
});
