// "Build my plan" form (spec F3, 1.5). Pure: form values in, validated data and table rows out.
// Rules: "Not taken yet" is never saved as 0. GPA is saved exactly as entered, with its scale.
// TOEFL is saved with its scale (new 1-6 scale since 21 January 2026).
import { z } from "zod";
import { MAJOR_GROUPS } from "@/config/majors";
import { startText } from "@/content/start";
import { isCountryCode } from "./countries";

const e = startText.errors;
const majorValues = MAJOR_GROUPS.map((m) => m.value) as [string, ...string[]];
const country = z.string().regex(/^[A-Z]{2}$/);
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(blankToUndefined, schema.optional());
// Accepts iPhone/EU decimal commas ("3,8" -> "3.8") while rejecting multiple separators.
const decimalInput = (v: unknown) => {
  if (typeof v !== "string") return v;
  const trimmed = v.trim();
  if (!trimmed) return undefined;
  return trimmed.includes(",") && !trimmed.includes(".") && trimmed.indexOf(",") === trimmed.lastIndexOf(",")
    ? trimmed.replace(",", ".")
    : trimmed;
};
// Normalizes spaces ("36 000 000"), thousands commas ("3,000"), or a decimal comma ("3000,50") in budgets.
const budgetInput = (v: unknown) => {
  if (typeof v !== "string") return v;
  const compact = v.replace(/[\s\u00A0]+/g, "");
  if (!compact) return undefined;
  if (/^\d{1,3}(?:,\d{3})+$/.test(compact)) return compact.replaceAll(",", "");
  return decimalInput(compact);
};
const year = (min: number, max: number, message: string) => z.coerce.number({ message }).int(e.yearRange).min(min, e.yearRange).max(max, e.yearRange);

const schema = z
  .object({
    firstName: optional(z.string().trim().max(40)),
    // Any country in the ISO list (user decision, 19 Dec 2026); spec 1.5 had five.
    citizenship: z.preprocess(blankToUndefined, z.string({ message: e.citizenshipRequired }).refine(isCountryCode, e.countryInvalid)),
    // Blank means "the same as my citizenship" (see toProfileRows).
    residenceCountry: optional(z.string().refine(isCountryCode, e.countryInvalid)),
    graduationYear: optional(year(2020, 2032, e.yearRange)),
    entryYear: z.preprocess(blankToUndefined, year(2026, 2030, e.entryYearRequired)),
    gpaValue: z.preprocess(decimalInput, z.coerce.number({ message: e.gpaRange }).positive(e.gpaRange).optional()),
    gpaScale: optional(z.enum(["4", "5", "10", "100", "other"])),
    diplomaType: optional(z.enum(["national", "a_level", "ib", "ap", "other"])),
    majorGroup: z.preprocess(blankToUndefined, z.enum(majorValues, { message: e.majorRequired })),
    secondMajorGroup: optional(z.enum(majorValues)),
    satStatus: z.enum(["taken", "planned", "not_taken"]),
    satScore: optional(z.coerce.number()),
    englishTest: z.enum(["ielts", "toefl", "none"]),
    englishStatus: z.enum(["taken", "planned", "not_taken"]),
    englishScore: z.preprocess(decimalInput, z.coerce.number().optional()),
    budgetAmount: z.preprocess(budgetInput, z.coerce.number({ message: e.budgetRequired }).min(0, e.budgetRequired)),
    budgetCurrency: z.preprocess(blankToUndefined, z.string({ message: e.currencyRequired }).regex(/^[A-Z]{3}$/, e.currencyRequired)),
    fundingNeed: z.preprocess(blankToUndefined, z.enum(["none", "partial", "nearly_full"], { message: e.fundingNeedRequired })),
    wantedCountries: z.array(country).default([]),
    avoidedCountries: z.array(country).default([]),
  })
  .superRefine((d, ctx) => {
    if (d.gpaValue != null) {
      if (!d.gpaScale) {
        ctx.addIssue({ code: "custom", path: ["gpaScale"], message: e.gpaScaleRequired });
      } else if (d.gpaScale === "other") {
        if (d.gpaValue > 1000) ctx.addIssue({ code: "custom", path: ["gpaValue"], message: e.gpaOtherMax });
      } else {
        const max = Number(d.gpaScale);
        if (Number.isFinite(max) && d.gpaValue > max) {
          ctx.addIssue({ code: "custom", path: ["gpaValue"], message: e.gpaScaleMax(max) });
        }
      }
    }

    if (d.satStatus === "taken") {
      if (d.satScore == null) ctx.addIssue({ code: "custom", path: ["satScore"], message: e.scoreRequired });
      else if (!Number.isInteger(d.satScore) || d.satScore < 400 || d.satScore > 1600) ctx.addIssue({ code: "custom", path: ["satScore"], message: e.satRange });
    }
    if (d.englishTest !== "none" && d.englishStatus === "taken") {
      const s = d.englishScore;
      const halfStep = s != null && Number.isInteger(s * 2);
      if (s == null) ctx.addIssue({ code: "custom", path: ["englishScore"], message: e.scoreRequired });
      else if (d.englishTest === "ielts" && (!halfStep || s < 0 || s > 9)) ctx.addIssue({ code: "custom", path: ["englishScore"], message: e.ieltsRange });
      else if (d.englishTest === "toefl" && (!halfStep || s < 1 || s > 6)) ctx.addIssue({ code: "custom", path: ["englishScore"], message: e.toeflRange });
    }

    if (d.wantedCountries.some((c) => d.avoidedCountries.includes(c))) {
      ctx.addIssue({ code: "custom", path: ["avoidedCountries"], message: e.countryOverlap });
    }
  });

export type ProfileForm = z.infer<typeof schema>;
export type ProfileFormInput = Record<string, unknown>;

/**
 * Validates the form. Errors are keyed by field name, one message each, ready to show next to the field.
 * currencies: the budget currencies allowed now (budgetCurrencies), so a currency without a rate is never saved.
 */
export function parseProfileForm(input: ProfileFormInput, currencies: readonly string[]): { ok: true; data: ProfileForm } | { ok: false; errors: Record<string, string> } {
  const result = schema.safeParse(input);
  const errors: Record<string, string> = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = String(issue.path[0] ?? "form");
      errors[field] ??= issue.message;
    }
    return { ok: false, errors };
  }
  if (!currencies.includes(result.data.budgetCurrency)) return { ok: false, errors: { budgetCurrency: e.currencyNoRate } };
  return { ok: true, data: result.data };
}

const SAT_SCALE = "400-1600";
const ENGLISH_SCALE = { ielts: "0-9", toefl: "1-6" } as const;

/** Rows for the profiles and test_scores tables (supabase/migrations/0002). */
export function toProfileRows(d: ProfileForm) {
  const profile = {
    first_name: d.firstName ?? null,
    citizenship: d.citizenship,
    // Residence rules (must_live_outside) need it, so a blank answer means the citizenship country.
    residence_country: d.residenceCountry ?? d.citizenship,
    graduation_year: d.graduationYear ?? null,
    entry_year: d.entryYear,
    gpa_value: d.gpaValue ?? null,
    gpa_scale: d.gpaValue != null ? (d.gpaScale ?? null) : null,
    diploma_type: d.diplomaType ?? null,
    major: d.majorGroup,
    second_major: d.secondMajorGroup ?? null,
    budget_amount: d.budgetAmount,
    budget_currency: d.budgetCurrency,
    funding_need: d.fundingNeed,
    wanted_countries: d.wantedCountries,
    avoided_countries: d.avoidedCountries,
    onboarding_step: 4,
    is_demo_copy: false,
  };
  const tests: { test_type: string; status: string; overall: number | null; score_scale: string }[] = [
    { test_type: "sat", status: d.satStatus, overall: d.satStatus === "taken" ? (d.satScore ?? null) : null, score_scale: SAT_SCALE },
  ];
  if (d.englishTest !== "none") {
    tests.push({
      test_type: d.englishTest,
      status: d.englishStatus,
      overall: d.englishStatus === "taken" ? (d.englishScore ?? null) : null,
      score_scale: ENGLISH_SCALE[d.englishTest],
    });
  }
  return { profile, tests };
}
