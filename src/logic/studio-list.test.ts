import { describe, expect, it } from "vitest";
import type { DeadlineRow, PartRow, SourceRow } from "./evaluate";
import { buildEssayList, listSummary, nextDeadline, publishedLimit, resolveLimit, type SavedEssay, type StudioUniversity } from "./studio-list";

const source = (id: string, url: string): SourceRow => ({ id, url, page_title: null, academic_year: "2026-27", status: "verified", checked_on: "2026-12-18", checked_by: "team", note: null });
const part = (p: Partial<PartRow> & Pick<PartRow, "id" | "university_id" | "part">): PartRow => ({ status: "required", count: null, limit_value: null, limit_unit: null, required_topics: null, source_id: null, ...p });
const deadline = (d: Partial<DeadlineRow> & Pick<DeadlineRow, "id" | "university_id" | "date">): DeadlineRow => ({ entry_year: 2027, round: "regular", kind: "application", year_confirmed: true, time: null, timezone: null, source_id: null, ...d });

// The data of spec 5.6 (checked 18 December 2026).
const nyuad: StudioUniversity = {
  id: "u-nyuad", slug: "nyu-abu-dhabi", name: "NYU Abu Dhabi", countryCode: "AE", reason: "match",
  parts: [
    part({ id: "p-ps", university_id: "u-nyuad", part: "personal_statement", limit_value: 650, limit_unit: "words", source_id: "s-ca" }),
    part({ id: "p-sup", university_id: "u-nyuad", part: "supplemental", status: "optional", limit_value: 250, limit_unit: "words", source_id: "s-nyu" }),
  ],
  deadlines: [deadline({ id: "d1", university_id: "u-nyuad", date: "2027-01-05" })],
  sources: { "s-ca": source("s-ca", "https://www.commonapp.org/"), "s-nyu": source("s-nyu", "https://meet.nyu.edu/") },
};
const mbzuai: StudioUniversity = {
  id: "u-mbzuai", slug: "mbzuai", name: "Mohamed bin Zayed University of Artificial Intelligence (MBZUAI)", countryCode: "AE", reason: "match",
  parts: [
    part({ id: "p-mb", university_id: "u-mbzuai", part: "personal_statement", required_topics: ["passion for AI", "effect on society", "career plans"], source_id: "s-mb" }),
    part({ id: "p-res", university_id: "u-mbzuai", part: "resume" }),
  ],
  deadlines: [deadline({ id: "d2", university_id: "u-mbzuai", date: "2026-12-30" }), deadline({ id: "d3", university_id: "u-mbzuai", date: "2026-12-01" })],
  sources: { "s-mb": source("s-mb", "https://mbzuai.ac.ae/study/ug-admission-process/") },
};
const mit: StudioUniversity = {
  id: "u-mit", slug: "mit", name: "Massachusetts Institute of Technology", countryCode: "US", reason: "saved",
  parts: [part({ id: "p-mit", university_id: "u-mit", part: "short_answers" }), part({ id: "p-port", university_id: "u-mit", part: "portfolio", status: "optional" })],
  deadlines: [],
  sources: {},
};

const essay = (e: Partial<SavedEssay> & Pick<SavedEssay, "id">): SavedEssay => ({
  universityId: null, partId: null, slot: 1, kind: "personal_statement", focus: "other", title: null, limitValue: null, limitUnit: null,
  status: "draft", updatedAt: "2026-12-19T10:00:00Z", latest: { number: 1, wordCount: 702, charCount: 3900, savedAt: "2026-12-19T10:00:00Z" }, ...e,
});

const today = "2026-12-20";

describe("buildEssayList (spec 2.6 Part 1)", () => {
  it("shows every required essay of a chosen university, with its limit and source (Done when 1)", () => {
    const [first, second] = buildEssayList({ universities: [nyuad, mbzuai], essays: [], entryYear: 2027, today });
    // MBZUAI first: its deadline is nearer. The resume is not an essay.
    expect(first.university?.slug).toBe("mbzuai");
    expect(first.rows).toHaveLength(1);
    expect(first.rows[0]).toMatchObject({ kind: "personal_statement", limit: null, status: "not_started", topics: ["passion for AI", "effect on society", "career plans"] });
    expect(first.rows[0].source?.url).toBe("https://mbzuai.ac.ae/study/ug-admission-process/");
    expect(first.deadline).toMatchObject({ date: "2026-12-30", daysLeft: 10 });

    expect(second.rows.map((r) => [r.kind, r.requirement, r.limit?.value, r.limit?.origin])).toEqual([
      ["personal_statement", "required", 650, "published"],
      ["supplemental", "optional", 250, "published"],
    ]);
    expect(second.rows[0].source?.url).toBe("https://www.commonapp.org/");
  });

  it("shows the student's saved essay with its status and words against the limit", () => {
    const saved = essay({ id: "e1", universityId: "u-nyuad", partId: "p-ps", status: "checked" });
    const [group] = buildEssayList({ universities: [nyuad], essays: [saved], entryYear: 2027, today });
    expect(group.rows[0]).toMatchObject({ essayId: "e1", status: "checked", progress: { count: 702, unit: "words" }, limit: { value: 650 } });
  });

  it("uses the limit the student entered only when none is published (spec 5.6)", () => {
    const saved = essay({ id: "e2", universityId: "u-mbzuai", partId: "p-mb", limitValue: 800, limitUnit: "words" });
    const [group] = buildEssayList({ universities: [mbzuai], essays: [saved], entryYear: 2027, today });
    expect(group.rows[0].limit).toEqual({ value: 800, unit: "words", origin: "student" });
    expect(group.rows[0].publishedLimit).toBeNull();
    expect(resolveLimit({ value: 650, unit: "words", origin: "published" }, { limitValue: 900, limitUnit: "words" })?.value).toBe(650);
    expect(publishedLimit("supplemental", { limit_value: 250, limit_unit: "words" })).toEqual({ value: 250, unit: "words", origin: "published" });
    expect(publishedLimit("personal_statement", { limit_value: null, limit_unit: null })).toBeNull();
    expect(publishedLimit("ucas", null)).toEqual({ value: 4000, unit: "characters", origin: "form" });
  });

  it("gives a part with no published count one row, plus every slot the student added", () => {
    const [group] = buildEssayList({ universities: [mit], essays: [essay({ id: "e3", universityId: "u-mit", partId: "p-mit", slot: 3, kind: "short_answer" })], entryYear: 2027, today });
    expect(group.rows.map((r) => [r.slot, r.status, r.partCount])).toEqual([[1, "not_started", null], [2, "not_started", null], [3, "draft", null]]);
    expect(group.deadline).toBeNull();
  });

  it("lists essays without a university last, and the student's own essays after the parts", () => {
    const own = essay({ id: "e4", universityId: "u-nyuad", kind: "scholarship", title: "Merit award" });
    const loose = essay({ id: "e5", kind: "ucas", latest: null });
    const groups = buildEssayList({ universities: [nyuad], essays: [own, loose], entryYear: 2027, today });
    expect(groups.map((g) => g.university?.slug ?? null)).toEqual(["nyu-abu-dhabi", null]);
    expect(groups[0].rows.at(-1)).toMatchObject({ essayId: "e4", requirement: "own", kind: "scholarship" });
    expect(groups[1].rows[0]).toMatchObject({ kind: "ucas", answers: 3, status: "not_started", limit: { value: 4000, unit: "characters", origin: "form" } });
    expect(listSummary(groups)).toEqual({ not_started: 3, draft: 1, checked: 0, final: 0 });
  });

  it("makes a UK personal statement a UCAS statement with the UCAS rules", () => {
    const uk: StudioUniversity = { ...nyuad, id: "u-uk", slug: "uk", name: "A UK university", countryCode: "GB", reason: "path", parts: [part({ id: "p-uk", university_id: "u-uk", part: "personal_statement" })], deadlines: [] };
    const [group] = buildEssayList({ universities: [uk], essays: [], entryYear: 2027, today });
    expect(group.rows[0]).toMatchObject({ kind: "ucas", answers: 3, limit: { value: 4000, unit: "characters" } });
    expect(group.rows[0].source?.url).toBe("https://ucas.com/node/457586");
    // A university opened by a chosen Next Best Move path keeps why it is on the list.
    expect(group.university?.reason).toBe("path");
  });
});

describe("nextDeadline", () => {
  it("skips passed deadlines and other entry years", () => {
    expect(nextDeadline(mbzuai, 2027, today)?.date).toBe("2026-12-30");
    expect(nextDeadline(mbzuai, 2028, today)).toBeNull();
    expect(nextDeadline(mbzuai, 2027, "2026-12-30")?.daysLeft).toBe(0);
  });
});
