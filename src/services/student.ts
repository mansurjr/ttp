// The logged-in student. The ID always comes from the session, never from the request (spec 6.3).
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { currencyFor, type DisplayCurrency } from "@/lib/format";
import { calendarDateInZone, DEFAULT_TIME_ZONE, studentTimeZone } from "@/logic/dates";
import { evaluateUniversity, type StudentInput, type UniversityCard, type UniversityRecord } from "@/logic/evaluate";
import { loadCheckedRecords, loadRates } from "./catalog";

export type TestStatus = "taken" | "planned" | "not_taken";

export interface Student {
  profileId: string;
  firstName: string | null;
  isDemo: boolean;
  /** False when the profile has no budget: the matching input turns it into 0, the screens say "Not confirmed". */
  budgetKnown: boolean;
  /** Student's IANA time zone (never a fixed offset), derived from residence/citizenship. */
  timeZone: string;
  /** Distinct status per test so screens preserve "Planned" separately from "Not taken yet". */
  testStatuses: { sat: TestStatus; ielts: TestStatus; toefl: TestStatus };
  input: StudentInput;
}

export interface ProfileRow {
  id: string; first_name: string | null; citizenship: string | null; residence_country: string | null;
  birth_year: number | null; graduation_year: number | null; entry_year: number | null;
  diploma_type: StudentInput["diplomaType"]; major: string | null; second_major: string | null;
  budget_amount: number | null; budget_currency: string | null; funding_need: StudentInput["fundingNeed"] | null;
  wanted_countries: string[]; avoided_countries: string[]; is_demo_copy: boolean;
}
export interface TestRow { test_type: string; status: string; overall: number | null; score_scale: string | null }

/** Read only the currency for a signed-in Explorer visitor. Keep it out of the shared public index. */
export async function loadBudgetCurrency(account: { id: string } | null): Promise<string | undefined> {
  if (!account) return undefined;
  const db = await createClient();
  const { data } = await db.from("profiles").select("budget_currency").eq("user_id", account.id).maybeSingle<{ budget_currency: string | null }>();
  return data?.budget_currency ?? undefined;
}

export async function getStudent(): Promise<Student | null> {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  // Require a real signed-in account (matches /start and /account; rejects legacy anonymous sessions).
  if (!auth.user || auth.user.is_anonymous || !auth.user.email) return null;
  const { data: profile } = await db.from("profiles").select("*").eq("user_id", auth.user.id).maybeSingle<ProfileRow>();
  if (!profile) return null;
  const { data: tests } = await db.from("test_scores").select("test_type, status, overall, score_scale").eq("profile_id", profile.id).returns<TestRow[]>();
  return toStudent(profile, tests);
}

const VALID_STATUS = new Set<string>(["taken", "planned", "not_taken"]);

function statusOf(tests: TestRow[] | null, type: string): TestStatus {
  const row = tests?.find((x) => x.test_type === type);
  return row && VALID_STATUS.has(row.status) ? (row.status as TestStatus) : "not_taken";
}

/** The matching input from the profile and test rows. Also used by the reminder job (src/services/reminders.ts). */
export function toStudent(profile: ProfileRow, tests: TestRow[] | null): Student {
  // "Not taken yet" stays missing, never 0 (spec F3).
  const taken = (type: string) => tests?.find((x) => x.test_type === type && x.status === "taken" && x.overall != null);
  const toefl = taken("toefl");
  return {
    profileId: profile.id,
    firstName: profile.first_name,
    isDemo: profile.is_demo_copy,
    budgetKnown: profile.budget_amount != null,
    timeZone: studentTimeZone(profile.residence_country, profile.citizenship),
    testStatuses: {
      sat: statusOf(tests, "sat"),
      ielts: statusOf(tests, "ielts"),
      toefl: statusOf(tests, "toefl"),
    },
    input: {
      citizenship: profile.citizenship ?? "",
      residenceCountry: profile.residence_country,
      birthYear: profile.birth_year,
      graduationYear: profile.graduation_year,
      entryYear: profile.entry_year ?? 2027,
      diplomaType: profile.diploma_type,
      majorGroup: profile.major,
      secondMajorGroup: profile.second_major,
      tests: {
        ...(taken("sat") ? { sat: Number(taken("sat")!.overall) } : {}),
        ...(taken("ielts") ? { ielts: Number(taken("ielts")!.overall) } : {}),
        ...(toefl ? { toefl: { score: Number(toefl.overall), scale: toefl.score_scale === "0-120" ? "0-120" : "1-6" } } : {}),
      },
      wantedCountries: profile.wanted_countries ?? [],
      avoidedCountries: profile.avoided_countries ?? [],
      fundingNeed: profile.funding_need ?? "nearly_full",
      budget: { amount: Number(profile.budget_amount ?? 0), currency: profile.budget_currency ?? "USD" },
    },
  };
}

/** Calendar date in the student's IANA time zone (defaults to Asia/Tashkent, never raw UTC). */
export function todayIso(timeZone: string = DEFAULT_TIME_ZONE): string {
  return calendarDateInZone(timeZone);
}

export interface EvaluatedUniversity {
  record: UniversityRecord;
  card: UniversityCard;
}

/** Every checked university evaluated for this student, best match first. */
export async function evaluateAll(input: StudentInput, timeZone?: string): Promise<{ items: EvaluatedUniversity[]; rateDates: Record<string, string>; currency: DisplayCurrency }> {
  const [records, { rates, dates }] = await Promise.all([loadCheckedRecords(), loadRates()]);
  const today = todayIso(timeZone ?? studentTimeZone(input.residenceCountry, input.citizenship));
  const items = records
    .map((record) => ({ record, card: evaluateUniversity(input, record, rates, today) }))
    .sort((a, b) => b.card.match.exact - a.card.match.exact);
  return { items, rateDates: dates, currency: currencyFor(input.budget.currency, rates, dates) };
}
