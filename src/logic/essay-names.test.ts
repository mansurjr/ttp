import { describe, expect, it } from "vitest";
import { buildNameIndex, findUniversityNames, shortUniversityName } from "./essay-names";

const HKUST = { id: "u-hkust", name: "The Hong Kong University of Science and Technology (HKUST)" };
const NYUAD = { id: "u-nyuad", name: "NYU Abu Dhabi" };
const MIT = { id: "u-mit", name: "Massachusetts Institute of Technology" };
const AMERICAN = { id: "u-au", name: "American University" };
const index = buildNameIndex([HKUST, NYUAD, MIT, AMERICAN, { id: "u-um", name: "University of Michigan" }]);
const names = (text: string, forUniversity: { id: string | null; name: string } | null) => findUniversityNames(text, index, forUniversity).map((h) => h.name);

describe("findUniversityNames", () => {
  it("finds another university by its name or short name (spec 2.6: an HKUST essay that names NYU Abu Dhabi)", () => {
    const text = "I want to study at HKUST because NYU Abu Dhabi has no such lab.";
    const hits = findUniversityNames(text, index, HKUST);
    expect(hits.map((h) => h.name)).toEqual(["NYU Abu Dhabi"]);
    expect(hits[0].spans.map((s) => text.slice(s.start, s.end))).toEqual(["NYU Abu Dhabi"]);
  });

  it("does not count the university's own names, or a name inside them", () => {
    expect(names("NYUAD and NYU Abu Dhabi and NYU are the same family.", NYUAD)).toEqual([]);
    expect(names("At MIT and the Massachusetts Institute of Technology", MIT)).toEqual([]);
    expect(names("The Hong Kong University of Science and Technology is in Clear Water Bay.", HKUST)).toEqual([]);
  });

  it("still finds a short name that only looks like part of the own name", () => {
    expect(names("I visited HKU last summer.", HKUST)).toEqual(["The University of Hong Kong"]);
  });

  it("finds well-known universities that are not in our data", () => {
    expect(names("My cousin studies at Stanford and at UCL.", MIT)).toEqual(["Stanford University", "University College London"]);
  });

  it("keeps capitals for short names, so plain words are not names", () => {
    expect(names("I want an American university that I can afford.", MIT)).toEqual([]);
    expect(names("Ich lerne mit Freunden.", HKUST)).toEqual([]);
    expect(names("American University has a great program.", MIT)).toEqual(["American University"]);
  });

  it("matches long names in any case", () => {
    expect(names("i also applied to the university of michigan.", MIT)).toEqual(["University of Michigan"]);
  });

  it("with no university, finds every name (UCAS)", () => {
    expect(names("MIT and HKUST", null)).toEqual(["Massachusetts Institute of Technology", "The Hong Kong University of Science and Technology (HKUST)"]);
  });
});

describe("shortUniversityName", () => {
  it("uses the short name in brackets", () => {
    expect(shortUniversityName(HKUST.name)).toBe("HKUST");
    expect(shortUniversityName("NYU Abu Dhabi")).toBe("NYU Abu Dhabi");
  });
});
