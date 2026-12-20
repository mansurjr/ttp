import { describe, expect, it } from "vitest";
import type { ProfileField } from "./advisor-actions";
import type { StudentInput } from "./evaluate";
import { matchEffect, parseProfileChange, toProfileAction, type MatchRow } from "./profile-change";

const TODAY = "2026-12-20";
const student = (): StudentInput => ({
  citizenship: "UZ", residenceCountry: "UZ", birthYear: 2008, graduationYear: 2026, entryYear: 2027,
  diplomaType: "national", majorGroup: "cs", secondMajorGroup: null,
  tests: { sat: 1400, ielts: 7 }, wantedCountries: ["US", "GB"], avoidedCountries: ["DE"],
  fundingNeed: "partial", budget: { amount: 20000, currency: "USD" },
});
const parse = (field: ProfileField, value: string, current = student()) => parseProfileChange({ field, value }, current, TODAY);
const reason = (r: ReturnType<typeof parseProfileChange>) => (r.ok ? "ok" : r.reason);

describe("parseProfileChange: scores", () => {
  it("SAT 400-1600 in steps of 10", () => {
    const r = parse("sat", "1450");
    expect(r).toMatchObject({ ok: true, value: 1450, fromLabel: "1400", toLabel: "1450" });
    expect(r.ok && r.next.tests.sat).toBe(1450);
    expect(reason(parse("sat", "400"))).toBe("ok");
    expect(reason(parse("sat", "1600"))).toBe("ok");
    expect(reason(parse("sat", "390"))).toBe("out_of_range");
    expect(reason(parse("sat", "1610"))).toBe("out_of_range");
    expect(reason(parse("sat", "1455"))).toBe("bad_step");
    expect(reason(parse("sat", "1400"))).toBe("same");
    expect(reason(parse("sat", "abc"))).toBe("bad_number");
    expect(reason(parse("sat", "-1400"))).toBe("bad_number");
    expect(reason(parse("sat", ""))).toBe("bad_number");
  });

  it("IELTS 0-9 in steps of 0.5", () => {
    expect(parse("ielts", "7.5")).toMatchObject({ ok: true, value: 7.5, fromLabel: "7.0", toLabel: "7.5" });
    expect(reason(parse("ielts", "0"))).toBe("ok");
    expect(reason(parse("ielts", "9"))).toBe("ok");
    expect(reason(parse("ielts", "9.5"))).toBe("out_of_range");
    expect(reason(parse("ielts", "7.25"))).toBe("bad_step");
    expect(reason(parse("ielts", "7"))).toBe("same");
  });

  it("TOEFL 0-120 whole numbers, saved on the 0-120 scale", () => {
    const r = parse("toefl", "100");
    expect(r).toMatchObject({ ok: true, value: 100, fromLabel: null, toLabel: "100" });
    expect(r.ok && r.next.tests.toefl).toEqual({ score: 100, scale: "0-120" });
    expect(reason(parse("toefl", "0"))).toBe("ok");
    expect(reason(parse("toefl", "120"))).toBe("ok");
    expect(reason(parse("toefl", "121"))).toBe("out_of_range");
    expect(reason(parse("toefl", "99.5"))).toBe("bad_step");
    const old = { ...student(), tests: { toefl: { score: 4.5, scale: "1-6" as const } } };
    expect(parse("toefl", "100", old)).toMatchObject({ ok: true, fromLabel: "4.5 / 6" });
    const same = { ...student(), tests: { toefl: { score: 100, scale: "0-120" as const } } };
    expect(reason(parse("toefl", "100", same))).toBe("same");
  });

  it("Duolingo 10-160 in steps of 5", () => {
    expect(parse("duolingo", "125")).toMatchObject({ ok: true, value: 125, fromLabel: null, toLabel: "125" });
    expect(reason(parse("duolingo", "10"))).toBe("ok");
    expect(reason(parse("duolingo", "160"))).toBe("ok");
    expect(reason(parse("duolingo", "5"))).toBe("out_of_range");
    expect(reason(parse("duolingo", "165"))).toBe("out_of_range");
    expect(reason(parse("duolingo", "122"))).toBe("bad_step");
  });
});

describe("parseProfileChange: budget and entry year", () => {
  it("budget is a whole number of 0 or more in the current currency", () => {
    const r = parse("budget_amount", "25,000");
    expect(r).toMatchObject({ ok: true, value: 25000, fromLabel: "20,000 USD", toLabel: "25,000 USD" });
    expect(r.ok && r.next.budget).toEqual({ amount: 25000, currency: "USD" });
    expect(reason(parse("budget_amount", "0"))).toBe("ok");
    expect(reason(parse("budget_amount", "100.5"))).toBe("bad_step");
    expect(reason(parse("budget_amount", "-5"))).toBe("bad_number");
    expect(reason(parse("budget_amount", "20000"))).toBe("same");
  });

  it("entry year is this year to this year + 3", () => {
    expect(parse("entry_year", "2028")).toMatchObject({ ok: true, value: 2028, fromLabel: "2027", toLabel: "2028" });
    expect(reason(parse("entry_year", "2026"))).toBe("ok");
    expect(reason(parse("entry_year", "2029"))).toBe("ok");
    expect(reason(parse("entry_year", "2025"))).toBe("out_of_range");
    expect(reason(parse("entry_year", "2030"))).toBe("out_of_range");
    expect(reason(parse("entry_year", "2027.5"))).toBe("bad_step");
    expect(reason(parse("entry_year", "2027"))).toBe("same");
  });
});

describe("parseProfileChange: countries", () => {
  it("adds an uppercase code and takes it off the avoided list", () => {
    const r = parse("add_country", " de ");
    expect(r).toMatchObject({ ok: true, value: "DE", fromLabel: "US, GB", toLabel: "US, GB, DE" });
    expect(r.ok && [r.next.wantedCountries, r.next.avoidedCountries]).toEqual([["US", "GB", "DE"], []]);
  });

  it("removes a wanted code", () => {
    const r = parse("remove_country", "gb");
    expect(r).toMatchObject({ ok: true, value: "GB", fromLabel: "US, GB", toLabel: "US" });
    expect(r.ok && r.next.wantedCountries).toEqual(["US"]);
  });

  it("rejects bad codes, adding a wanted one and removing one not wanted", () => {
    expect(reason(parse("add_country", "USA"))).toBe("bad_country");
    expect(reason(parse("add_country", "XX"))).toBe("bad_country");
    expect(reason(parse("add_country", "US"))).toBe("already_wanted");
    expect(reason(parse("remove_country", "FR"))).toBe("not_wanted");
  });

  it("rejects an unknown field", () => {
    expect(reason(parseProfileChange({ field: "gpa" as ProfileField, value: "4" }, student(), TODAY))).toBe("bad_field");
  });
});

describe("parseProfileChange: no mutation", () => {
  it("never changes the student it was given", () => {
    const current = student();
    const copy = structuredClone(current);
    const changes: [ProfileField, string][] = [["sat", "1500"], ["ielts", "8"], ["toefl", "110"], ["duolingo", "130"], ["budget_amount", "1000"],
      ["entry_year", "2028"], ["add_country", "DE"], ["remove_country", "US"]];
    for (const [field, value] of changes) expect(parseProfileChange({ field, value }, current, TODAY).ok).toBe(true);
    expect(current).toEqual(copy);
  });
});

describe("matchEffect", () => {
  const row = (id: string, list: MatchRow["list"]): MatchRow => ({ id, name: `Uni ${id}`, list });

  it("lists universities that open and close as matches, with counts", () => {
    const before = [row("a", "match"), row("b", "not_yet"), row("c", "match"), row("d", "not_fit")];
    const after = [row("a", "match"), row("b", "match"), row("c", "not_yet"), row("d", "not_fit")];
    expect(matchEffect(before, after)).toEqual({
      opened: [{ id: "b", name: "Uni b" }], closed: [{ id: "c", name: "Uni c" }], matchesBefore: 2, matchesAfter: 2,
    });
  });

  it("caps the names at 8 but not the counts", () => {
    const ids = Array.from({ length: 10 }, (_, i) => `u${i}`);
    const effect = matchEffect(ids.map((id) => row(id, "not_yet")), ids.map((id) => row(id, "match")));
    expect(effect.opened).toHaveLength(8);
    expect(effect).toMatchObject({ closed: [], matchesBefore: 0, matchesAfter: 10 });
    expect(matchEffect(ids.map((id) => row(id, "match")), []).closed).toHaveLength(8);
  });

  it("builds a profile_update action with a key", () => {
    const parsed = parse("sat", "1450");
    if (!parsed.ok) throw new Error("expected ok");
    const effect = matchEffect([], [row("a", "match")]);
    expect(toProfileAction("sat", parsed, effect)).toEqual({
      kind: "profile_update", key: "profile_update|sat|1450", field: "sat", value: 1450, fromLabel: "1400", toLabel: "1450", effect,
    });
  });
});
