import { describe, expect, it } from "vitest";
import { programsForEssay } from "./essay-context";

const programs = [
  { name: "Architecture", major_group: "architecture" },
  { name: "Biology", major_group: "biology" },
  { name: "Computer Science", major_group: "computer_science" },
  { name: "Electrical Engineering", major_group: "engineering" },
  { name: "Economics", major_group: null },
];

describe("programsForEssay (spec 6.9: a few checked facts)", () => {
  it("sends no programs for a university whose data is not checked", () => {
    expect(programsForEssay({ programs, checked: false, majors: ["computer_science"], max: 8 })).toEqual([]);
  });

  it("puts the student's majors first, in their order, then the others by name", () => {
    expect(programsForEssay({ programs, checked: true, majors: ["engineering", "computer_science"], max: 3 })).toEqual([
      "Electrical Engineering",
      "Computer Science",
      "Architecture",
    ]);
  });

  it("lists by name when the major is not known, and never twice", () => {
    const twice = [...programs, { name: "Biology", major_group: "biology" }];
    expect(programsForEssay({ programs: twice, checked: true, majors: [null], max: 8 })).toEqual([
      "Architecture",
      "Biology",
      "Computer Science",
      "Economics",
      "Electrical Engineering",
    ]);
  });
});
