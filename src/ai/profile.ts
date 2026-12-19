// The student's profile as the AI may see it (spec 6.6: never name, email or school), and which fields are
// filled in or missing (spec F8, 6.5 `based_on`). Pure: rows in, result out.
import { MAJOR_GROUPS } from "@/config/majors";
import { profileText } from "@/content/profile";
import { startText } from "@/content/start";
import type { ProfileField } from "./schemas";
import type { AiProfile, TestView } from "./tool-context";

export interface ProfileRow {
  citizenship: string | null;
  residence_country: string | null;
  graduation_year: number | null;
  entry_year: number | null;
  gpa_value: number | string | null;
  gpa_scale: string | null;
  diploma_type: string | null;
  major: string | null;
  second_major: string | null;
  budget_amount: number | string | null;
  budget_currency: string | null;
  funding_need: AiProfile["funding_need"];
  wanted_countries: string[] | null;
  avoided_countries: string[] | null;
}
export interface TestRow { test_type: string; status: string; overall: number | string | null; score_scale: string | null }
export interface ActivityRow {
  name: string; category: string | null; role: string | null; description: string | null;
  hours_per_week: number | string | null; weeks_per_year: number | null;
}
export interface HonorRow { title: string; level: string | null; year: number | null }

export interface ProfileRows {
  profile: ProfileRow;
  tests: TestRow[];
  activities: ActivityRow[];
  honors: HonorRow[];
}

let regionNames: Intl.DisplayNames | null = null;

/**
 * "UZ" → "Uzbekistan". The fixed names from the plan form come first, so every page says "Hong Kong" (Intl says
 * "Hong Kong SAR China"). Other codes use Intl; unknown codes stay as they are.
 */
export function countryName(code: string): string {
  const upper = code.trim().toUpperCase();
  const fixed = startText.countries[upper] ?? startText.citizenships[upper];
  if (fixed) return fixed;
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(upper) ?? code;
  } catch {
    return code;
  }
}

export function majorName(value: string | null): string | null {
  if (!value) return null;
  return MAJOR_GROUPS.find((m) => m.value === value)?.label ?? value;
}

const num = (v: number | string | null) => (v == null || v === "" ? null : Number(v));
const STATUSES: TestView["status"][] = ["taken", "planned", "not_taken"];

function testView(tests: TestRow[], type: string): TestView {
  const row = tests.find((t) => t.test_type === type);
  if (!row) return { status: "not_entered", score: null, scale: null };
  const status = (STATUSES as string[]).includes(row.status) ? (row.status as TestView["status"]) : "not_entered";
  // "Not taken yet" stays without a score, never 0 (spec F3).
  return { status, score: status === "taken" ? num(row.overall) : null, scale: row.score_scale };
}

export function toAiProfile(rows: ProfileRows): AiProfile {
  const p = rows.profile;
  const gpa = num(p.gpa_value);
  const budget = num(p.budget_amount);
  return {
    citizenship: p.citizenship ? countryName(p.citizenship) : null,
    residence_country: p.residence_country ? countryName(p.residence_country) : null,
    graduation_year: p.graduation_year,
    entry_year: p.entry_year,
    gpa: gpa != null ? { value: gpa, scale: p.gpa_scale } : null,
    diploma_type: p.diploma_type,
    major: majorName(p.major),
    second_major: p.second_major && p.second_major !== p.major ? majorName(p.second_major) : null,
    tests: { sat: testView(rows.tests, "sat"), ielts: testView(rows.tests, "ielts"), toefl: testView(rows.tests, "toefl") },
    budget: budget != null && p.budget_currency ? { amount: budget, currency: p.budget_currency, per: "year" } : null,
    funding_need: p.funding_need,
    wanted_countries: (p.wanted_countries ?? []).map(countryName),
    avoided_countries: (p.avoided_countries ?? []).map(countryName),
    activities: rows.activities.map((a) => ({
      name: a.name, category: a.category, role: a.role, description: a.description,
      hours_per_week: num(a.hours_per_week), weeks_per_year: a.weeks_per_year,
    })),
    honors: rows.honors.map((h) => ({ title: h.title, level: h.level, year: h.year })),
  };
}

const taken = (t: TestView) => t.status === "taken" && t.score != null;

/** Fields the student really filled in. Only these can be `based_on` (spec 6.5). */
export function filledFields(p: AiProfile): ProfileField[] {
  const filled: Record<ProfileField, boolean> = {
    citizenship: p.citizenship != null,
    residence_country: p.residence_country != null,
    graduation_year: p.graduation_year != null,
    entry_year: p.entry_year != null,
    gpa: p.gpa != null,
    diploma_type: p.diploma_type != null,
    major: p.major != null,
    second_major: p.second_major != null,
    sat: taken(p.tests.sat),
    ielts: taken(p.tests.ielts),
    toefl: taken(p.tests.toefl),
    budget: p.budget != null,
    funding_need: p.funding_need != null,
    wanted_countries: p.wanted_countries.length > 0,
    avoided_countries: p.avoided_countries.length > 0,
    activities: p.activities.length > 0,
    honors: p.honors.length > 0,
  };
  return (Object.keys(filled) as ProfileField[]).filter((f) => filled[f]);
}

/** Labels of important fields that are empty (spec F8: listed separately, never called a weakness). */
export function missingInformation(p: AiProfile): string[] {
  const l = profileText.missingLabels;
  const missing: string[] = [];
  if (p.citizenship == null) missing.push(l.citizenship);
  if (p.residence_country == null) missing.push(l.residence_country);
  if (p.graduation_year == null) missing.push(l.graduation_year);
  if (p.gpa == null) missing.push(l.gpa);
  if (p.diploma_type == null) missing.push(l.diploma_type);
  if (!taken(p.tests.sat)) missing.push(l.sat);
  if (!taken(p.tests.ielts) && !taken(p.tests.toefl)) missing.push(l.english);
  if (p.budget == null) missing.push(l.budget);
  if (p.funding_need == null) missing.push(l.funding_need);
  if (!p.activities.length) missing.push(l.activities);
  return missing;
}

/** JSON with sorted keys, so the same profile always gives the same hash (spec 6.6 "Save results"). */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}
