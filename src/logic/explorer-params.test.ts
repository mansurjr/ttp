// The Explorer's URL (spec F21): every value is checked, a bad one is dropped, the rest still works.
import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS, explorerQuery, withKnownOptions, type ExplorerFilters } from "./explorer";
import { parseFilters } from "./explorer-params";

const filters = (extra: Partial<ExplorerFilters> = {}): ExplorerFilters => ({ ...DEFAULT_FILTERS, ...extra });

describe("parseFilters: the URL is never trusted", () => {
  it("no search params gives the defaults", () => {
    expect(parseFilters({})).toEqual(DEFAULT_FILTERS);
  });

  it("reads every valid filter", () => {
    expect(parseFilters({
      q: "  tech  ", sort: "admit_asc", country: "ae", major: "computer_science",
      sat: "optional", admitMin: "5", admitMax: "40", satMin: "1400", satMax: "1600", tuitionMax: "40000",
      closing: "1", funding: "1", page: "2",
    })).toEqual({
      q: "tech", sort: "admit_asc", country: "AE", major: "computer_science",
      satOptional: true, admit: { min: 5, max: 40 }, sat: { min: 1400, max: 1600 }, tuitionMax: 40000,
      closingSoon: true, bestFunding: true, page: 2,
    });
  });

  it("ignores garbage instead of failing", () => {
    expect(parseFilters({
      sort: "rank", country: "USA", major: "<script>", type: "castle", sat: "maybe",
      admitMin: "abc", satMax: "1e9x", tuitionMax: "free", closing: "yes", funding: "2", page: "-3",
    })).toEqual(DEFAULT_FILTERS);
    expect(parseFilters({ page: "abc", satMin: "", admitMax: "" })).toEqual(DEFAULT_FILTERS);
  });

  it("old School type and SAT policy links still open the list (those menus are gone)", () => {
    expect(parseFilters({ type: "public", sat: "required" })).toEqual(DEFAULT_FILTERS);
    expect(parseFilters({ type: "private_nonprofit", sat: "not_used", page: "2" })).toEqual(filters({ page: 2 }));
    expect(parseFilters({ type: "public", sat: "optional" })).toEqual(filters({ satOptional: true }));
  });

  it("the old 'recommended' order is gone: deadline is the default now (spec F21)", () => {
    expect(parseFilters({ sort: "recommended" }).sort).toBeNull();
  });

  it("a well-formed country or major the data does not have is dropped too (country=XX, major=nursing)", () => {
    const options = { countries: [{ code: "US", name: "United States" }], majors: ["business"] };
    expect(withKnownOptions(parseFilters({ country: "XX", major: "nursing", page: "2" }), options)).toEqual(filters({ page: 2 }));
    expect(withKnownOptions(parseFilters({ country: "us", major: "business" }), options)).toMatchObject({ country: "US", major: "business" });
  });

  it("uses the first value when a parameter repeats", () => {
    expect(parseFilters({ country: ["AE", "US"], page: ["3", "9"] })).toMatchObject({ country: "AE", page: 3 });
  });

  it("clamps ranges to the slider bounds and swaps a reversed range", () => {
    expect(parseFilters({ admitMin: "-5", admitMax: "500" }).admit).toEqual({ min: 0, max: 100 });
    expect(parseFilters({ satMin: "200", satMax: "9999" }).sat).toEqual({ min: 400, max: 1600 });
    expect(parseFilters({ satMin: "1500", satMax: "1200" }).sat).toEqual({ min: 1200, max: 1500 });
    expect(parseFilters({ admitMin: "12.7" }).admit).toEqual({ min: 13, max: 100 });
  });

  it("a tuition limit at the top of the slider means no limit; a negative one is $0", () => {
    expect(parseFilters({ tuitionMax: "100000" }).tuitionMax).toBeNull();
    expect(parseFilters({ tuitionMax: "250000" }).tuitionMax).toBeNull();
    expect(parseFilters({ tuitionMax: "-1" }).tuitionMax).toBe(0);
  });

  it("cuts a very long search and keeps page numbers sane", () => {
    expect(parseFilters({ q: "a".repeat(500) }).q).toHaveLength(100);
    expect(parseFilters({ page: "0" }).page).toBe(1);
    expect(parseFilters({ page: "99999999" }).page).toBe(10_000);
  });
});

describe("explorerQuery and parseFilters", () => {
  it("round-trip", () => {
    const all = filters({
      q: "data science", sort: "tuition_asc", country: "US", major: "business",
      satOptional: true, admit: { min: 10, max: 60 }, sat: { min: 1000, max: 1400 }, tuitionMax: 0,
      closingSoon: true, bestFunding: true, page: 4,
    });
    expect(parseFilters(Object.fromEntries(new URLSearchParams(explorerQuery(all))))).toEqual(all);
  });
});
