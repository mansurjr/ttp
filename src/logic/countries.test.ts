import { describe, expect, it } from "vitest";
import { ALL_COUNTRIES, countryName, isCountryCode, searchCountries } from "./countries";

describe("isCountryCode", () => {
  it("accepts any country in the ISO list, not only a few", () => {
    for (const code of ["BR", "UZ", "NG", "IN", "US", "VN", "MX"]) expect(isCountryCode(code)).toBe(true);
  });

  it("rejects bad shapes, unknown codes, places nobody lives and the old OTHER choice", () => {
    for (const value of ["br", "BRA", "XX", "AQ", "OTHER", "", " BR", null, 42, ["BR"], "constructor"]) {
      expect(isCountryCode(value)).toBe(false);
    }
  });
});

describe("countryName", () => {
  it("uses the fixed English name", () => {
    expect(countryName("HK")).toBe("Hong Kong");
    expect(countryName("br")).toBe("Brazil");
  });

  it("keeps an unknown code instead of a blank", () => {
    expect(countryName("XX")).toBe("XX");
  });
});

describe("searchCountries", () => {
  it("finds names by their start, the start of a word, or the exact code", () => {
    expect(searchCountries("bra").map((c) => c.code)).toEqual(["BR"]);
    expect(searchCountries("korea").map((c) => c.code).sort()).toEqual(["KP", "KR"]);
    expect(searchCountries("us")[0].code).toBe("US");
  });

  it("ignores case and accents", () => {
    expect(searchCountries("COTE").map((c) => c.code)).toEqual(["CI"]);
    expect(searchCountries("reunion").map((c) => c.code)).toEqual(["RE"]);
  });

  it("puts names that start with the text before names with a matching word", () => {
    expect(searchCountries("guinea").map((c) => c.code)).toEqual(["GN", "GW", "GQ", "PG"]);
  });

  it("an empty search lists every country, A to Z", () => {
    expect(searchCountries("  ")).toHaveLength(ALL_COUNTRIES.length);
    expect(ALL_COUNTRIES[0].name).toBe("Afghanistan");
    expect(ALL_COUNTRIES.length).toBeGreaterThan(230);
  });

  it("returns nothing for text that matches no country", () => {
    expect(searchCountries("zzzz")).toEqual([]);
  });
});
