import { describe, expect, it } from "vitest";
import { LABEL_MAX_CHARS, shortLabel } from "./label";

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
