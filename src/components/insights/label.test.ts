import { describe, expect, it } from "vitest";
import { LABEL_MAX_CHARS, middleLabel, shortLabel } from "./label";

describe("shortLabel", () => {
  it("keeps a label that fits", () => {
    expect(shortLabel("Amherst College")).toBe("Amherst College");
    expect(shortLabel("Koc University (KU)")).toBe("Koc University (KU)");
    expect(shortLabel("Computer Science")).toBe("Computer Science");
  });

  it("uses the short name in brackets for a long name", () => {
    expect(shortLabel("The Hong Kong University of Science and Technology (HKUST)")).toBe("HKUST");
    expect(shortLabel("Mohamed bin Zayed University of Artificial Intelligence (MBZUAI)")).toBe("MBZUAI");
  });

  it("cuts a long name without brackets and adds an ellipsis", () => {
    const out = shortLabel("Korea Advanced Institute of Science and Technology");
    expect(out.endsWith("…")).toBe(true);
    expect(out.length).toBeLessThanOrEqual(LABEL_MAX_CHARS);
    expect(out).toBe("Korea Advanced Instit…");
  });

  it("does not leave a space before the ellipsis", () => {
    expect(shortLabel("University of Science and Technology", 15)).toBe("University of…");
  });

  it("cuts a bracket name that is still too long", () => {
    expect(shortLabel("Some Long University Name (A Very Long Short Name Indeed)", 10)).toBe("A Very Lo…");
  });

  it("trims spaces around the label", () => {
    expect(shortLabel("  Koc University  ")).toBe("Koc University");
  });
});

describe("middleLabel", () => {
  it("keeps a label that fits", () => {
    expect(middleLabel("Amherst College", 20)).toBe("Amherst College");
    expect(middleLabel("  Koc University  ", 20)).toBe("Koc University");
  });

  it("keeps the last words, so two names that start the same stay apart", () => {
    const short = middleLabel("Abilene Christian University", 20);
    const long = middleLabel("Abilene Christian University-Undergraduate Online", 20);
    expect(short).toBe("Abilene C…University");
    expect(long).toBe("Abilene Chris…Online");
    expect(short.length).toBeLessThanOrEqual(20);
    expect(long.length).toBeLessThanOrEqual(20);
    expect(middleLabel("Massachusetts Institute of Technology", 20)).toBe("Massachus…Technology");
  });

  it("keeps the last characters when the last word is too long", () => {
    expect(middleLabel("Supercalifragilistic Interdisciplinarity", 20)).toBe("Supercali…iplinarity");
  });

  it("uses the short name in brackets for a long name", () => {
    expect(middleLabel("The Hong Kong University of Science and Technology (HKUST)", 20)).toBe("HKUST");
  });

  it("does not leave a space next to the ellipsis", () => {
    expect(middleLabel("Art and Design of the Modern Town", 20)).toBe("Art and Design…Town");
  });

  it("keeps about half for the start on a short axis", () => {
    expect(middleLabel("Korea Advanced Institute of Science and Technology", 9)).toBe("Kore…logy");
  });
});
