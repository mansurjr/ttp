import { describe, expect, it } from "vitest";
import { profileText } from "@/content/profile";
import { checkProfileReport, findWrittenFacts } from "./checks";
import { SAVED_ADVISOR_EXAMPLE, SAVED_REPORT_EXAMPLE } from "./saved-example";
import { PROFILE_FIELDS, ProfileReportSchema } from "./schemas";

// The saved examples follow the same rules as a live answer (spec 6.7, 6.5): no prices, dates or percentages.
describe("saved examples (spec 6.7)", () => {
  it("the advisor example writes no prices, dates, percentages or links", () => {
    const texts = [SAVED_ADVISOR_EXAMPLE.message, ...SAVED_ADVISOR_EXAMPLE.warnings, ...SAVED_ADVISOR_EXAMPLE.followUps];
    expect(texts.flatMap(findWrittenFacts)).toEqual([]);
    expect(SAVED_ADVISOR_EXAMPLE.followUps.length).toBeLessThanOrEqual(3);
  });

  it("the report example has the right format and passes the server checks for the demo student", () => {
    expect(ProfileReportSchema.safeParse(SAVED_REPORT_EXAMPLE).success).toBe(true);
    const demoFilled = new Set<string>(PROFILE_FIELDS.filter((f) => !["second_major", "toefl", "avoided_countries", "activities", "honors"].includes(f)));
    const { report, textHasFacts } = checkProfileReport(SAVED_REPORT_EXAMPLE, {
      filled: demoFilled,
      missing: [profileText.missingLabels.activities],
      fallbackSteps: profileText.fallbackSteps,
    });
    expect(textHasFacts).toBe(false);
    expect(report.strengths).toHaveLength(SAVED_REPORT_EXAMPLE.strengths.length);
    expect(report.improvements).toHaveLength(SAVED_REPORT_EXAMPLE.improvements.length);
    expect(report.next_steps).toHaveLength(3);
  });

  it("the report example loses a point when its field is empty (spec F8: nothing invented)", () => {
    const noIelts = new Set<string>(["sat", "gpa", "major", "funding_need", "wanted_countries"]);
    const { report } = checkProfileReport(SAVED_REPORT_EXAMPLE, { filled: noIelts, missing: [profileText.missingLabels.english], fallbackSteps: profileText.fallbackSteps });
    expect(report.strengths.map((s) => s.based_on)).not.toContain("ielts");
    expect(report.missing_information).toEqual([profileText.missingLabels.english]);
  });
});
