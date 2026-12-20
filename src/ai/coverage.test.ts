// Questions about countries without checked universities (user report, 20 Dec 2026).
import { describe, expect, it } from "vitest";
import { advisorText } from "@/content/advisor";
import { coverageAnswer, destinationCountries, uncoveredCountries } from "./coverage";

const COVERED = new Set(["AE", "HK", "SA", "US"]);

describe("destinationCountries", () => {
  it("finds a country by name, other name, city or adjective before a university word", () => {
    expect(destinationCountries("lets create for me roadmap for turkey universitites that cheaper")).toEqual(["TR"]);
    expect(destinationCountries("Study in Türkiye?")).toEqual(["TR"]);
    expect(destinationCountries("Best universities in Istanbul")).toEqual(["TR"]);
    expect(destinationCountries("Are Turkish universities cheap?")).toEqual(["TR"]);
    expect(destinationCountries("Can I study in the UK or Germany?")).toEqual(["GB", "DE"]);
  });

  it("skips the country the student comes from or lives in", () => {
    expect(destinationCountries("I'm from Turkey, which universities fit me?")).toEqual([]);
    expect(destinationCountries("I live in Turkey and want to study in Dubai")).toEqual(["AE"]);
    expect(destinationCountries("As a citizen of Uzbekistan, can I apply to MIT?")).toEqual([]);
  });

  it("does not take an adjective about the student or a language as a destination", () => {
    expect(destinationCountries("I am Turkish, what can I afford?")).toEqual([]);
    expect(destinationCountries("Which universities have English programs?")).toEqual([]);
    expect(destinationCountries("Do I need a Turkish student visa document?")).toEqual([]);
  });

  it("finds the US in capitals, as 'the US', 'USA' or 'America', but not 'us' or Latin America", () => {
    expect(destinationCountries("Universities in the US for me")).toEqual(["US"]);
    expect(destinationCountries("Is the USA too expensive?")).toEqual(["US"]);
    expect(destinationCountries("Can you help us plan?")).toEqual([]);
    expect(destinationCountries("Universities in Latin America")).toEqual([]);
    expect(destinationCountries("I want to study in America")).toEqual(["US"]);
  });

  it("needs a university word after an ambiguous name", () => {
    expect(destinationCountries("Is Georgia Tech a match?")).toEqual([]);
    expect(destinationCountries("Georgia universities")).toEqual(["GE"]);
    expect(destinationCountries("Ask Jordan for a letter")).toEqual([]);
  });
});

// Cases found by the adversarial probe (20 Dec 2026).
describe("destinationCountries: probe findings", () => {
  it("does not answer for where someone lives, a relative's school or the student's own university", () => {
    expect(destinationCountries("University of New Mexico admission requirements")).toEqual([]);
    expect(destinationCountries("My mother lives in Germany, can I study in Saudi?")).toEqual(["SA"]);
    expect(destinationCountries("Im from Tashkent, Uzbekistan and staying in Germany now")).toEqual([]);
    expect(destinationCountries("Im currently living at Istanbul, what are my options?")).toEqual([]);
    expect(destinationCountries("Can I use my Russian universities' credits?")).toEqual([]);
    expect(destinationCountries("My brother studies at a Korean university, what about me?")).toEqual([]);
  });

  it("finds England, Oxford, Cambridge University, other spellings, typos, local names and known universities", () => {
    expect(destinationCountries("England universities")).toEqual(["GB"]);
    expect(destinationCountries("Universities in New England")).toEqual([]);
    expect(destinationCountries("Oxford or Cambridge University requirements")).toEqual(["GB"]);
    expect(destinationCountries("MIT in Cambridge")).toEqual([]);
    expect(destinationCountries("Czech Republic universities")).toEqual(["CZ"]);
    expect(destinationCountries("Netherland universities")).toEqual(["NL"]);
    expect(destinationCountries("Can I study in the U.K")).toEqual(["GB"]);
    expect(destinationCountries("Deutschland universities")).toEqual(["DE"]);
    expect(destinationCountries("Almanya universitetlari")).toEqual(["DE"]);
    expect(destinationCountries("Turky universities")).toEqual(["TR"]);
    expect(destinationCountries("METU or Bilkent?")).toEqual(["TR"]);
    expect(destinationCountries("KAIST admission")).toEqual(["KR"]);
  });

  it("tells North Korea from South Korea", () => {
    expect(destinationCountries("north korea")).toEqual(["KP"]);
    expect(destinationCountries("Study in Korea")).toEqual(["KR"]);
  });
});

describe("uncoveredCountries", () => {
  it("answers when every study country is outside the checked data", () => {
    expect(uncoveredCountries("roadmap for turkey universities that are cheaper", COVERED)).toEqual(["TR"]);
    expect(uncoveredCountries("Germany or Japan?", COVERED)).toEqual(["DE", "JP"]);
  });

  it("lets the AI answer when no country is named or one of them is covered", () => {
    expect(uncoveredCountries("Create my application roadmap.", COVERED)).toBeNull();
    expect(uncoveredCountries("Compare Turkey and the UAE for me", COVERED)).toBeNull();
    expect(uncoveredCountries("I'm from Turkey. Which universities can I afford?", COVERED)).toBeNull();
  });
});

describe("coverageAnswer", () => {
  it("says what we do not know and which countries we do cover, A to Z", () => {
    const text = coverageAnswer(["TR"], COVERED, advisorText.answer);
    expect(text).toContain("Turkey is not in our checked data yet.");
    expect(text).toContain("Today our checked data covers Hong Kong, Saudi Arabia, United Arab Emirates and United States.");
  });

  it("joins two countries with 'and' and uses 'are'", () => {
    expect(coverageAnswer(["DE", "JP"], new Set(), advisorText.answer)).toMatch(/^Germany and Japan are not in our checked data yet\./);
  });
});
