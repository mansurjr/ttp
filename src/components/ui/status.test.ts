// Tests for the single status badge (declutter pass): one badge per card, level or list name, never both.
import { describe, expect, it } from "vitest";
import { statusFor } from "./status";

describe("statusFor", () => {
  it("shows the level for a match", () => {
    expect(statusFor("target", "match")).toEqual({ text: "Target", tone: "warn" });
    expect(statusFor("ambitious", "match")).toEqual({ text: "Ambitious", tone: "bad" });
    expect(statusFor("more_accessible", "match")).toEqual({ text: "More Accessible", tone: "ok" });
  });

  it("shows the level for a university outside the student's countries", () => {
    expect(statusFor("target", "not_chosen")).toEqual({ text: "Target", tone: "warn" });
  });

  it("shows the list name for Not Yet and Not a Fit, whatever the level", () => {
    expect(statusFor("more_accessible", "not_yet")).toEqual({ text: "Not Yet", tone: "warn" });
    expect(statusFor("ambitious", "not_fit")).toEqual({ text: "Not a Fit", tone: "off" });
  });
});
