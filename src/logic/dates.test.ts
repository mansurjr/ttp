import { describe, expect, it } from "vitest";
import { calendarDateInZone, DEFAULT_TIME_ZONE, studentTimeZone } from "./dates";

describe("calendarDateInZone", () => {
  it("uses the student's IANA time zone so 03:45 in Tashkent stays on 20 December instead of 19 December UTC", () => {
    // 2026-12-19T22:45:00Z is 2026-12-20 03:45:00 in Asia/Tashkent (UTC+5).
    const beforeFiveAmTashkent = new Date("2026-12-19T22:45:00Z");
    expect(calendarDateInZone("Asia/Tashkent", beforeFiveAmTashkent)).toBe("2026-12-20");
    expect(calendarDateInZone("UTC", beforeFiveAmTashkent)).toBe("2026-12-19");
    expect(calendarDateInZone("America/New_York", beforeFiveAmTashkent)).toBe("2026-12-19");
  });

  it("falls back safely to the default Central Asia time zone for unknown zones", () => {
    const sample = new Date("2026-12-19T22:45:00Z");
    expect(calendarDateInZone("Not/A_Zone", sample)).toBe(calendarDateInZone(DEFAULT_TIME_ZONE, sample));
  });
});

describe("studentTimeZone", () => {
  it("prefers residence country, then citizenship, then default Tashkent time", () => {
    expect(studentTimeZone("UZ", "US")).toBe("Asia/Tashkent");
    expect(studentTimeZone("DE", "UZ")).toBe("Europe/Berlin");
    expect(studentTimeZone(null, "KZ")).toBe("Asia/Almaty");
    expect(studentTimeZone(null, null)).toBe(DEFAULT_TIME_ZONE);
  });
});
