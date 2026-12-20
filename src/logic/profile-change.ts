// One profile change the advisor proposes (a score, the budget, the entry year, a country). Pure: text in, checked value out.
// Code checks every range here; the student still taps Apply, and the server runs this again before it writes.
import { actionKey, type AdvisorAction, type ProfileChangeRequest, type ProfileEffect, type ProfileField } from "./advisor-actions";
import { isCountryCode } from "./countries";
import { calendarDateInZone } from "./dates";
import type { StudentInput, UniversityCard } from "./evaluate";

export type ProfileChangeReason =
  | "bad_field" | "bad_number" | "out_of_range" | "bad_step" | "same" | "bad_country" | "already_wanted" | "not_wanted";

export type ProfileChangeResult =
  | { ok: true; value: number | string; next: StudentInput; fromLabel: string | null; toLabel: string }
  | { ok: false; reason: ProfileChangeReason };

type NumberField = Exclude<ProfileField, "add_country" | "remove_country">;
interface NumberRule { min: number; max: number; step: number }

/** Official score scales. TOEFL is the 0-120 iBT scale only; budget is any whole amount in the current currency. */
function numberRule(field: NumberField, year: number): NumberRule {
  switch (field) {
    case "sat": return { min: 400, max: 1600, step: 10 };
    case "ielts": return { min: 0, max: 9, step: 0.5 };
    case "toefl": return { min: 0, max: 120, step: 1 };
    case "duolingo": return { min: 10, max: 160, step: 5 };
    case "budget_amount": return { min: 0, max: Number.MAX_SAFE_INTEGER, step: 1 };
    case "entry_year": return { min: year, max: year + 3, step: 1 };
  }
}

const NUMBER = /^\d+(\.\d+)?$/;

function onStep(value: number, step: number): boolean {
  const n = value / step;
  return Math.abs(n - Math.round(n)) < 1e-9;
}

/** Text "1,450" / "7.5" -> number, or null when it is not a plain non-negative number. */
function readNumber(text: string, field: NumberField): number | null {
  // Thousands separators only make sense for money: "20,000" or "20 000".
  const clean = field === "budget_amount" ? text.trim().replace(/[,\s_]/g, "") : text.trim();
  return NUMBER.test(clean) ? Number(clean) : null;
}

function currentNumber(field: NumberField, current: StudentInput): number | null {
  switch (field) {
    case "sat": return current.tests.sat ?? null;
    case "ielts": return current.tests.ielts ?? null;
    case "toefl": return current.tests.toefl?.scale === "0-120" ? current.tests.toefl.score : null;
    case "duolingo": return current.tests.duolingo ?? null;
    case "budget_amount": return current.budget.amount;
    case "entry_year": return current.entryYear;
  }
}

function numberLabel(field: NumberField, value: number, currency: string): string {
  if (field === "ielts") return value.toFixed(1);
  if (field === "budget_amount") return `${value.toLocaleString("en-US")} ${currency}`;
  return String(value);
}

function fromNumberLabel(field: NumberField, current: StudentInput): string | null {
  // An old TOEFL on the 1-6 scale is still shown, so the student sees what is replaced.
  if (field === "toefl" && current.tests.toefl?.scale === "1-6") return `${current.tests.toefl.score} / 6`;
  const value = currentNumber(field, current);
  return value === null ? null : numberLabel(field, value, current.budget.currency);
}

function withNumber(field: NumberField, value: number, current: StudentInput): StudentInput {
  switch (field) {
    case "sat": return { ...current, tests: { ...current.tests, sat: value } };
    case "ielts": return { ...current, tests: { ...current.tests, ielts: value } };
    case "toefl": return { ...current, tests: { ...current.tests, toefl: { score: value, scale: "0-120" } } };
    case "duolingo": return { ...current, tests: { ...current.tests, duolingo: value } };
    case "budget_amount": return { ...current, budget: { ...current.budget, amount: value } };
    case "entry_year": return { ...current, entryYear: value };
  }
}

const countriesLabel = (codes: readonly string[]): string | null => (codes.length ? codes.join(", ") : null);

/**
 * Checks one proposed profile change and returns the student as it would be after it. Never changes `current`.
 * `today` (YYYY-MM-DD) sets "this year" for entry_year (this year .. this year + 3); pass it from the caller to stay pure.
 * Country labels are the whole wanted list before and after ("US, GB" -> "US, GB, DE").
 */
export function parseProfileChange(req: ProfileChangeRequest, current: StudentInput, today: string = calendarDateInZone()): ProfileChangeResult {
  const { field } = req;
  const text = typeof req.value === "string" ? req.value : "";

  if (field === "add_country" || field === "remove_country") {
    const code = text.trim().toUpperCase();
    if (!isCountryCode(code)) return { ok: false, reason: "bad_country" };
    const wanted = current.wantedCountries;
    if (field === "add_country") {
      if (wanted.includes(code)) return { ok: false, reason: "already_wanted" };
      const nextWanted = [...wanted, code];
      // A country cannot be wanted and avoided at once.
      const next = { ...current, wantedCountries: nextWanted, avoidedCountries: current.avoidedCountries.filter((c) => c !== code) };
      return { ok: true, value: code, next, fromLabel: countriesLabel(wanted), toLabel: nextWanted.join(", ") };
    }
    if (!wanted.includes(code)) return { ok: false, reason: "not_wanted" };
    const nextWanted = wanted.filter((c) => c !== code);
    return { ok: true, value: code, next: { ...current, wantedCountries: nextWanted }, fromLabel: countriesLabel(wanted), toLabel: countriesLabel(nextWanted) ?? "" };
  }

  if (!["sat", "ielts", "toefl", "duolingo", "budget_amount", "entry_year"].includes(field)) return { ok: false, reason: "bad_field" };
  const value = readNumber(text, field);
  if (value === null) return { ok: false, reason: "bad_number" };
  const rule = numberRule(field, Number(today.slice(0, 4)));
  if (value < rule.min || value > rule.max) return { ok: false, reason: "out_of_range" };
  if (!onStep(value, rule.step)) return { ok: false, reason: "bad_step" };
  if (currentNumber(field, current) === value) return { ok: false, reason: "same" };
  return {
    ok: true, value, next: withNumber(field, value, current),
    fromLabel: fromNumberLabel(field, current), toLabel: numberLabel(field, value, current.budget.currency),
  };
}

export type MatchRow = Pick<UniversityCard, "list"> & { id: string; name: string };

/** At most this many names in "opened" and "closed", so one card stays short. */
const EFFECT_NAMES_MAX = 8;

/** Which universities become a match, and which stop being one, after a change. Counts are not capped. */
export function matchEffect(before: readonly MatchRow[], after: readonly MatchRow[]): ProfileEffect {
  const wasMatch = new Set(before.filter((u) => u.list === "match").map((u) => u.id));
  const isMatch = new Set(after.filter((u) => u.list === "match").map((u) => u.id));
  const opened = after.filter((u) => u.list === "match" && !wasMatch.has(u.id)).map(({ id, name }) => ({ id, name }));
  const closed = before.filter((u) => u.list === "match" && !isMatch.has(u.id)).map(({ id, name }) => ({ id, name }));
  return { opened: opened.slice(0, EFFECT_NAMES_MAX), closed: closed.slice(0, EFFECT_NAMES_MAX), matchesBefore: wasMatch.size, matchesAfter: isMatch.size };
}

/** The profile_update card for a checked change and its effect on the student's matches. */
export function toProfileAction(field: ProfileField, parsed: Extract<ProfileChangeResult, { ok: true }>, effect: ProfileEffect): AdvisorAction {
  const draft = { kind: "profile_update" as const, field, value: parsed.value, fromLabel: parsed.fromLabel, toLabel: parsed.toLabel, effect };
  return { ...draft, key: actionKey(draft) };
}
