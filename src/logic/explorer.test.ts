// University Explorer (spec F21): row mapping, search, filters, sort orders and pages.
// Rule checked everywhere: missing data is never treated as 0 (spec 1.6 rule 2).
// The URL parsing has its own test (explorer-params.test.ts).
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FILTERS, acronym, activeFilterKeys, admitPercent, applyFilters, clearFilter, effectiveSort, explorerQuery,
  isBindingRound, listOptions, nameWords, paginate, resetFilters, sortItems, toExplorerItem, withKnownOptions,
  type ExplorerFilters, type ExplorerItem, type ExplorerOptions, type ExplorerRow,
} from "./explorer";

const TODAY = "2026-12-19";
const RATES = { USD: 1, HKD: 8 };

const item = (name: string, extra: Partial<ExplorerItem> = {}): ExplorerItem => ({
  id: name.toLowerCase().replace(/\W+/g, "-"),
  slug: name.toLowerCase().replace(/\W+/g, "-"),
  name,
  country: "United States",
  countryCode: "US",
  city: null,
  logo: null,
  tier: "official_bulk",
  type: "private_nonprofit",
  admitRate: null,
  tuition: null,
  tuitionWaived: null,
  sat: null,
  satMinimum: null,
  satPolicy: "unknown",
  majorGroups: [],
  programCount: 0,
  nextDeadline: null,
  website: null,
  funding: null,
  ...extra,
});

const usdTuition = (dollars: number) => ({
  usdCents: { low: dollars * 100, high: dollars * 100 },
  original: { amountMin: dollars, amountMax: dollars, currency: "USD", year: "2026-27", sourceId: "s-tuition" },
});

const filters = (extra: Partial<ExplorerFilters> = {}): ExplorerFilters => ({ ...DEFAULT_FILTERS, ...extra });
const names = (items: ExplorerItem[]) => items.map((i) => i.name);
const run = (items: ExplorerItem[], extra: Partial<ExplorerFilters>, majorLabels?: Record<string, string>) =>
  names(applyFilters(items, filters(extra), TODAY, majorLabels));

const mitRow: ExplorerRow = {
  id: "mit", slug: "mit", name: "Massachusetts Institute of Technology", country: "United States", country_code: "US",
  city: "Cambridge", data_tier: "checked", type: "private_nonprofit", website: "https://www.mit.edu/", admit_rate: 0.046,
  costs: [
    { category: "tuition", amount_min: 66720, amount_max: 66720, currency: "USD", academic_year: "2026-27", payment_frequency: "yearly", source_id: "s-tuition" },
    { category: "room_board", amount_min: 20000, amount_max: 20000, currency: "USD", academic_year: "2026-27", payment_frequency: "yearly", source_id: "s-tuition" },
  ],
  requirements: [
    { type: "sat_total", policy: "required", minimum: null, range_low: 1520, range_high: 1580 },
    { type: "ielts", policy: "required", minimum: 7, range_low: null, range_high: null },
  ],
  deadlines: [
    { kind: "application", date: "2026-11-01", round: "early_action", source_id: "s-old" },
    { kind: "aid", date: "2027-01-02", round: "regular", source_id: "s-aid" },
    { kind: "application", date: "2027-01-04", round: "regular", source_id: "s-deadline" },
  ],
  programs: [{ major_group: "mathematics" }, { major_group: "computer_science" }, { major_group: "computer_science" }, { major_group: null }],
  scholarships: [{ type: "need_based", certainty: "policy", covers: ["tuition", "housing", "food"], amount_kind: "full_need", source_id: "s-aid" }],
};

const bareRow = (extra: Partial<ExplorerRow> = {}): ExplorerRow => ({
  id: "x", slug: "x", name: "X", country: "United States", country_code: "US", city: null, data_tier: "official_bulk",
  type: null, website: null, admit_rate: null, costs: [], requirements: [], deadlines: [], programs: [], scholarships: [],
  ...extra,
});

describe("toExplorerItem: database row to list item", () => {
  it("maps a hand-checked university: tuition, SAT range, next open deadline, majors, funding", () => {
    const mit = toExplorerItem(mitRow, RATES, TODAY);
    expect(mit).toMatchObject({
      tier: "checked",
      countryCode: "US",
      admitRate: 0.046,
      tuition: usdTuition(66720),
      tuitionWaived: null,
      sat: { low: 1520, high: 1580 },
      satPolicy: "required",
      majorGroups: ["computer_science", "mathematics"],
      programCount: 4,
      nextDeadline: { date: "2027-01-04", round: "regular", sourceId: "s-deadline" }, // the 1 Nov deadline has passed
      website: "https://www.mit.edu/",
      logo: null,
      funding: { kind: "policy", coversLiving: true },
    });
  });

  it("converts another currency with the saved rate and keeps the published amount", () => {
    const row = bareRow({ costs: [{ category: "tuition", amount_min: 260000, amount_max: 260000, currency: "HKD", academic_year: "2027-28", payment_frequency: "yearly", source_id: "s" }] });
    expect(toExplorerItem(row, RATES, TODAY).tuition).toEqual({
      usdCents: { low: 3_250_000, high: 3_250_000 }, // HKD 260,000 / 8 = $32,500
      original: { amountMin: 260000, amountMax: 260000, currency: "HKD", year: "2027-28", sourceId: "s" },
    });
  });

  it("without a saved rate the dollar value is unknown, not 0, and the published amount stays", () => {
    const row = bareRow({ costs: [{ category: "tuition", amount_min: 9000, amount_max: null, currency: "EUR", academic_year: null, payment_frequency: null, source_id: null }] });
    expect(toExplorerItem(row, RATES, TODAY).tuition).toEqual({
      usdCents: null,
      original: { amountMin: 9000, amountMax: 9000, currency: "EUR", year: null, sourceId: null },
    });
  });

  it("turns a tuition paid per semester into a yearly amount and ignores one-time payments", () => {
    const semester = bareRow({ costs: [{ category: "tuition", amount_min: 5000, amount_max: 5000, currency: "USD", academic_year: null, payment_frequency: "semester", source_id: null }] });
    const once = bareRow({ costs: [{ category: "tuition", amount_min: 5000, amount_max: 5000, currency: "USD", academic_year: null, payment_frequency: "once", source_id: null }] });
    expect(toExplorerItem(semester, RATES, TODAY).tuition?.usdCents).toEqual({ low: 1_000_000, high: 1_000_000 });
    expect(toExplorerItem(once, RATES, TODAY).tuition).toBeNull();
  });

  it("missing data stays missing: no tuition, no SAT rule, no deadline, no admit rate", () => {
    const bare = toExplorerItem(bareRow(), RATES, TODAY);
    expect(bare).toMatchObject({ tuition: null, tuitionWaived: null, sat: null, satMinimum: null, satPolicy: "unknown", nextDeadline: null, admitRate: null, type: null, funding: null });
  });

  it("a 0% admit rate is not a real rate, so it becomes unknown (spec 1.6 rule 2)", () => {
    expect(toExplorerItem(bareRow({ admit_rate: 0 }), RATES, TODAY).admitRate).toBeNull();
    expect(toExplorerItem(bareRow({ admit_rate: 0.026 }), RATES, TODAY).admitRate).toBe(0.026);
  });

  it("a tuition waiver by policy keeps its source, with a published SAT minimum (KFUPM)", () => {
    const kfupm = toExplorerItem(bareRow({
      data_tier: "checked",
      requirements: [{ type: "sat_total", policy: "required", minimum: 1350, range_low: null, range_high: null }],
      scholarships: [{ type: "tuition_waiver", certainty: "policy", covers: ["tuition"], amount_kind: "full_tuition", source_id: "s-fees" }],
    }), RATES, TODAY);
    expect(kfupm).toMatchObject({ tuition: null, tuitionWaived: { sourceId: "s-fees" }, satMinimum: 1350, sat: null, funding: { kind: "policy", coversLiving: false } });
  });

  it("the next deadline is the soonest round that is not binding (spec F21: NYU Abu Dhabi, 5 Jan 2027, regular)", () => {
    const nyuad = bareRow({
      deadlines: [
        { kind: "application", date: "2027-01-01", round: "early_decision_2", source_id: "s" },
        { kind: "application", date: "2027-01-05", round: "regular", source_id: "s" },
      ],
    });
    expect(toExplorerItem(nyuad, RATES, TODAY).nextDeadline).toEqual({ date: "2027-01-05", round: "regular", sourceId: "s" });
  });

  it("a binding round is the next deadline only when no other round is still open", () => {
    const row = bareRow({
      deadlines: [
        { kind: "application", date: "2026-11-01", round: "regular", source_id: "s" },
        { kind: "application", date: "2027-01-01", round: "early_decision_2", source_id: "s" },
      ],
    });
    expect(toExplorerItem(row, RATES, TODAY).nextDeadline).toMatchObject({ date: "2027-01-01", round: "early_decision_2" });
  });

  it("funding kind is the most certain award; living cover counts only inside that group", () => {
    const row = bareRow({
      data_tier: "checked",
      scholarships: [
        { type: "partial", certainty: "competitive", covers: ["tuition", "housing"], amount_kind: "fixed", source_id: null },
        { type: "full_tuition", certainty: "policy", covers: ["tuition"], amount_kind: "full_tuition", source_id: null },
      ],
    });
    expect(toExplorerItem(row, RATES, TODAY).funding).toEqual({ kind: "policy", coversLiving: false });
  });

  it("bulk data has no award data, so funding stays unknown", () => {
    const row = bareRow({ scholarships: [{ type: "partial", certainty: "policy", covers: [], amount_kind: null, source_id: null }] });
    expect(toExplorerItem(row, RATES, TODAY).funding).toBeNull();
  });
});

describe("small helpers", () => {
  it("admitPercent: one decimal without float noise; unknown stays unknown", () => {
    expect(admitPercent({ admitRate: 0.046 })).toBe(4.6);
    expect(admitPercent({ admitRate: 0.8 })).toBe(80);
    expect(admitPercent({ admitRate: null })).toBeNull();
  });

  it("isBindingRound: early decision rounds only", () => {
    expect(isBindingRound("early_decision_1")).toBe(true);
    expect(isBindingRound("early_decision_2")).toBe(true);
    expect(isBindingRound("early_action")).toBe(false);
    expect(isBindingRound("regular")).toBe(false);
  });

  it("nameWords and acronym skip small words and a part in brackets", () => {
    expect(nameWords("Massachusetts Institute of Technology")).toEqual(["Massachusetts", "Institute", "Technology"]);
    expect(acronym("Massachusetts Institute of Technology")).toBe("mit");
    expect(acronym("King Fahd University of Petroleum and Minerals (KFUPM)")).toBe("kfupm");
    expect(acronym("University of California-Los Angeles")).toBe("ucla");
    expect(acronym("École Polytechnique")).toBe("ep");
  });
});

describe("explorerQuery: filters back to the URL", () => {
  it("writes nothing for the defaults and leaves out page 1", () => {
    expect(explorerQuery(DEFAULT_FILTERS)).toBe("");
    expect(explorerQuery(filters({ page: 1, country: "AE" }))).toBe("country=AE");
  });
});

describe("withKnownOptions: codes the data does not have are dropped", () => {
  const options: ExplorerOptions = { countries: [{ code: "AE", name: "United Arab Emirates" }, { code: "US", name: "United States" }], majors: ["business", "computer_science"] };

  it("an unknown country or major becomes 'no filter', so the list is not empty for nothing", () => {
    expect(withKnownOptions(filters({ country: "XX" }), options)).toEqual(DEFAULT_FILTERS);
    expect(withKnownOptions(filters({ major: "nursing" }), options)).toEqual(DEFAULT_FILTERS);
    expect(withKnownOptions(filters({ country: "XX", major: "business", page: 2 }), options)).toEqual(filters({ major: "business", page: 2 }));
  });

  it("known codes stay, and the input is returned as it is", () => {
    const known = filters({ country: "AE", major: "computer_science" });
    expect(withKnownOptions(known, options)).toBe(known);
  });
});

describe("applyFilters", () => {
  const mit = item("Massachusetts Institute of Technology", {
    tier: "checked", city: "Cambridge", admitRate: 0.046, tuition: usdTuition(66720), sat: { low: 1520, high: 1580 },
    satPolicy: "required", majorGroups: ["computer_science", "mathematics"], nextDeadline: { date: "2027-01-04", round: "regular", sourceId: null },
    funding: { kind: "policy", coversLiving: true },
  });
  const nyuad = item("NYU Abu Dhabi", { tier: "checked", country: "United Arab Emirates", countryCode: "AE", satPolicy: "optional", tuition: usdTuition(71662) });
  const kfupm = item("King Fahd University of Petroleum and Minerals", { tier: "checked", countryCode: "SA", type: "public", tuitionWaived: { sourceId: null }, satMinimum: 1350, satPolicy: "required" });
  const state = item("Évora State College", { type: "public", admitRate: 0.8, tuition: usdTuition(9000), sat: { low: 1000, high: 1200 }, satPolicy: "considered", majorGroups: ["business"] });
  const unknown = item("Mystery College");
  const all = [mit, nyuad, kfupm, state, unknown];

  it("the defaults keep everything, including universities with missing data", () => {
    expect(run(all, {})).toEqual(names(all));
  });

  it("search finds the name without case or accents", () => {
    expect(run(all, { q: "TECHNOLOGY" })).toEqual([mit.name]);
    expect(run(all, { q: "evora" })).toEqual([state.name]);
    expect(run(all, { q: "cambridge" })).toEqual([mit.name]);
    expect(run(all, { q: "abu dhabi" })).toEqual([nyuad.name]);
  });

  it("search finds a short name: \"MIT\" finds MIT (spec F21: find a university in under one minute)", () => {
    expect(run(all, { q: "MIT" })).toEqual([mit.name]);
    expect(run(all, { q: "mit" })).toEqual([mit.name]);
    expect(run(all, { q: "M.I.T." })).toEqual([mit.name]);
  });

  it("search matches at the start of a word, never inside one", () => {
    const noise = [
      item("Careers Unlimited"),
      item("Bryant University", { city: "Smithfield" }),
      item("Summit Christian College"),
      item("Mitchell College"),
    ];
    expect(run([mit, ...noise], { q: "mit" })).toEqual([mit.name, "Mitchell College"]);
    expect(run(noise, { q: "smith" })).toEqual(["Bryant University"]); // the city starts with it
    expect(run(noise, { q: "ted" })).toEqual([]);
  });

  it("search finds a major by the start of its name, from 3 letters", () => {
    expect(run(all, { q: "computer" })).toEqual([mit.name]);
    expect(run(all, { q: "Busi" })).toEqual([state.name]);
    const arts = item("Zed Institute", { majorGroups: ["arts"] });
    expect(run([arts], { q: "art" })).toEqual([arts.name]);
    expect(run([arts], { q: "ar" })).toEqual([]); // too short to match a major
  });

  it("search finds a major by the words the Major menu shows, passed in as data", () => {
    const labels = { computer_science: "Computer science", interdisciplinary: "Interdisciplinary studies", other: "Other programs" };
    const mixed = item("Zed Institute", { majorGroups: ["interdisciplinary"] });
    expect(run([mit, mixed], { q: "Interdisciplinary studies" }, labels)).toEqual([mixed.name]);
    expect(run([mit, mixed], { q: "computer science" }, labels)).toEqual([mit.name]);
    expect(run([mit, mixed], { q: "science" }, labels)).toEqual([mit.name]); // any word of the label
  });

  it("the catch-all group 'other' is never a search match", () => {
    const labels = { other: "Other programs" };
    const catchAll = item("Zed Institute", { majorGroups: ["other"] });
    expect(run([catchAll], { q: "oth" }, labels)).toEqual([]);
    expect(run([catchAll], { q: "other programs" }, labels)).toEqual([]);
    expect(run([catchAll], { major: "other" }, labels)).toEqual([catchAll.name]); // the menu still works
  });

  it("country, major and school type", () => {
    expect(run(all, { country: "AE" })).toEqual([nyuad.name]);
    expect(run(all, { major: "mathematics" })).toEqual([mit.name]);
    expect(run(all, { type: "public" })).toEqual([kfupm.name, state.name]);
  });

  it("SAT policy: 'optional' also covers 'considered' and 'recommended'; unknown matches no policy", () => {
    expect(run(all, { satPolicy: "optional" })).toEqual([nyuad.name, state.name]);
    expect(run(all, { satPolicy: "required" })).toEqual([mit.name, kfupm.name]);
    expect(run(all, { satPolicy: "not_used" })).toEqual([]);
  });

  it("acceptance rate: inclusive bounds; unknown rates are hidden only while the filter is on", () => {
    expect(run(all, { admit: { min: 0, max: 5 } })).toEqual([mit.name]); // 4.6%
    expect(run(all, { admit: { min: 80, max: 100 } })).toEqual([state.name]); // exactly 80%
    expect(run(all, { admit: { min: 5, max: 79 } })).toEqual([]);
  });

  it("SAT range keeps a university when its middle 50% overlaps the range", () => {
    expect(run(all, { sat: { min: 1400, max: 1600 } })).toEqual([mit.name, kfupm.name]);
    expect(run(all, { sat: { min: 1550, max: 1600 } })).toEqual([mit.name, kfupm.name]); // 1520-1580 overlaps at the top
    expect(run(all, { sat: { min: 1150, max: 1300 } })).toEqual([state.name]); // 1000-1200 overlaps at the bottom
  });

  it("a published SAT minimum counts as 'minimum or more'; no SAT data is hidden while the filter is on", () => {
    expect(run(all, { sat: { min: 400, max: 1349 } })).toEqual([state.name]);
    expect(run(all, { sat: { min: 400, max: 1350 } })).toEqual([kfupm.name, state.name]);
    expect(run(all, { sat: { min: 400, max: 1600 } })).toContain(unknown.name); // full range = no filter
  });

  it("tuition limit: compares the yearly dollar amount, keeps waived tuition, hides unknown tuition", () => {
    expect(run(all, { tuitionMax: 40000 })).toEqual([kfupm.name, state.name]);
    expect(run(all, { tuitionMax: 9000 })).toEqual([kfupm.name, state.name]); // exactly $9,000
    expect(run(all, { tuitionMax: 0 })).toEqual([kfupm.name]);
    expect(run(all, { tuitionMax: null })).toContain(unknown.name);
  });

  it("the high side of a tuition range must fit under the limit", () => {
    const range = item("Range U", { tuition: { ...usdTuition(10000), usdCents: { low: 1_000_000, high: 2_000_000 } } });
    expect(run([range], { tuitionMax: 15000 })).toEqual([]);
    expect(run([range], { tuitionMax: 20000 })).toEqual([range.name]);
  });

  it("closing soon: an open deadline in the next 60 days, never a passed or unknown one", () => {
    const at = (date: string) => item(date, { nextDeadline: { date, round: "regular", sourceId: null } });
    const list = [at("2026-12-18"), at("2026-12-19"), at("2027-02-17"), at("2027-02-18"), unknown];
    expect(run(list, { closingSoon: true })).toEqual(["2026-12-19", "2027-02-17"]);
  });

  it("best funding keeps only universities with confirmed funding", () => {
    expect(run(all, { bestFunding: true })).toEqual([mit.name]);
  });

  it("does not change the input list", () => {
    const copy = structuredClone(all);
    applyFilters(all, filters({ country: "US", sat: { min: 1400, max: 1600 } }), TODAY);
    expect(all).toEqual(copy);
  });
});

describe("sortItems", () => {
  const a = item("Alpha College", { admitRate: 0.5, tuition: usdTuition(30000) });
  const b = item("Beta University", { tier: "checked", admitRate: 0.1, tuition: usdTuition(60000), nextDeadline: { date: "2027-02-01", round: "regular", sourceId: null }, funding: { kind: "competitive", coversLiving: true } });
  const c = item("Gamma Institute", { tier: "checked", tuitionWaived: { sourceId: null }, nextDeadline: { date: "2027-01-04", round: "regular", sourceId: null }, funding: { kind: "policy", coversLiving: false } });
  const d = item("Delta School", { admitRate: 0.9, funding: { kind: "unclear", coversLiving: true } });
  const e = item("Epsilon Academy", { tier: "checked", funding: { kind: "policy", coversLiving: true } });
  const f = item("Zeta College", { funding: { kind: "competitive", coversLiving: false } });
  const list = [a, b, c, d, e, f];

  it("name A to Z", () => {
    expect(names(sortItems(list, "name"))).toEqual([a.name, b.name, d.name, e.name, c.name, f.name]);
  });

  it("acceptance rate both ways; unknown rates always last", () => {
    expect(names(sortItems(list, "admit_asc"))).toEqual([b.name, a.name, d.name, e.name, c.name, f.name]);
    expect(names(sortItems(list, "admit_desc"))).toEqual([d.name, a.name, b.name, e.name, c.name, f.name]);
  });

  it("tuition low to high: waived first, unknown tuition last (never as $0)", () => {
    expect(names(sortItems(list, "tuition_asc"))).toEqual([c.name, a.name, b.name, d.name, e.name, f.name]);
  });

  it("deadline: soonest first, unknown last", () => {
    expect(names(sortItems(list, "deadline"))).toEqual([c.name, b.name, a.name, d.name, e.name, f.name]);
  });

  it("best funding (spec F21): policy, then competitive, then unclear; living cover first inside each group", () => {
    expect(names(sortItems(list, "funding"))).toEqual([e.name, c.name, b.name, f.name, d.name, a.name]);
  });

  it("with a search, an exact full or short name comes first in any order", () => {
    const mit = item("Massachusetts Institute of Technology");
    const mitchell = item("Mitchell College", { admitRate: 0.01 });
    expect(names(sortItems([mitchell, mit], "admit_asc", "MIT"))).toEqual([mit.name, mitchell.name]);
    expect(names(sortItems([mitchell, mit], "admit_asc", "mitchell college"))).toEqual([mitchell.name, mit.name]);
    expect(names(sortItems([mitchell, mit], "admit_asc"))).toEqual([mitchell.name, mit.name]); // no search: the order only
  });

  it("returns a new list and leaves the input alone", () => {
    const before = names(list);
    expect(sortItems(list, "name")).not.toBe(list);
    expect(names(list)).toEqual(before);
  });
});

describe("effectiveSort", () => {
  it("deadline by default (spec F21); quick lists bring their own order unless the visitor chose one", () => {
    expect(effectiveSort(filters())).toBe("deadline");
    expect(effectiveSort(filters({ closingSoon: true }))).toBe("deadline");
    expect(effectiveSort(filters({ bestFunding: true }))).toBe("funding");
    expect(effectiveSort(filters({ bestFunding: true, sort: "name" }))).toBe("name");
  });
});

describe("paginate", () => {
  const many = Array.from({ length: 60 }, (_, i) => item(`U${String(i).padStart(2, "0")}`));

  it("cuts the list into pages", () => {
    const first = paginate(many, 1, 25);
    expect(first).toMatchObject({ page: 1, pages: 3, total: 60, from: 1, to: 25 });
    expect(first.items).toHaveLength(25);
    expect(paginate(many, 3, 25)).toMatchObject({ page: 3, from: 51, to: 60 });
    expect(paginate(many, 3, 25).items).toHaveLength(10);
  });

  it("keeps the page inside the bounds", () => {
    expect(paginate(many, 99, 25)).toMatchObject({ page: 3, from: 51, to: 60 });
    expect(paginate(many, 0, 25)).toMatchObject({ page: 1, from: 1 });
    expect(paginate(many, Number.NaN, 25)).toMatchObject({ page: 1 });
  });

  it("an empty list is page 1 of 1", () => {
    expect(paginate([], 5, 25)).toEqual({ items: [], page: 1, pages: 1, total: 0, from: 0, to: 0 });
  });
});

describe("active filters", () => {
  it("lists what is switched on, clears one, and resets all but the search", () => {
    const f = filters({ q: "tech", country: "AE", sat: { min: 1400, max: 1600 }, closingSoon: true, sort: "name", page: 3 });
    expect(activeFilterKeys(f)).toEqual(["q", "country", "sat", "closingSoon"]);
    expect(clearFilter(f, "sat")).toEqual({ ...f, sat: DEFAULT_FILTERS.sat, page: 1 });
    expect(resetFilters(f)).toEqual({ ...DEFAULT_FILTERS, q: "tech" });
    expect(activeFilterKeys(DEFAULT_FILTERS)).toEqual([]);
  });
});

describe("listOptions", () => {
  it("countries and majors present in the data, each once", () => {
    const list = [
      item("A", { countryCode: "US", country: "United States", majorGroups: ["business", "arts"] }),
      item("B", { countryCode: "AE", country: "United Arab Emirates", majorGroups: ["business"] }),
      item("C", { countryCode: "US", country: "United States" }),
    ];
    expect(listOptions(list)).toEqual({
      countries: [{ code: "AE", name: "United Arab Emirates" }, { code: "US", name: "United States" }],
      majors: ["arts", "business"],
    });
  });
});
