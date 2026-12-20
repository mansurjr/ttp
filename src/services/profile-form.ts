// The saved answers of the logged-in student, as values for the "Build my plan" form (spec F3). Server only.
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { budgetCurrencies } from "@/logic/currency";
import { loadRates } from "./catalog";

export type FormValues = Record<string, string | string[]>;

const text = (v: unknown) => (v == null ? "" : String(v));
// numeric columns can arrive as "3000.00": show them the way a student typed them.
const num = (v: unknown) => (v == null || v === "" ? "" : String(Number(v)));

/** USD plus every currency with a saved official rate. Only USD when the rates cannot be read. */
export async function loadBudgetCurrencies(): Promise<string[]> {
  try {
    return budgetCurrencies((await loadRates()).rates);
  } catch {
    return ["USD"];
  }
}

export interface LoadedPlanForm {
  values: FormValues;
  updatedAt: string | null;
}

/** null when there is no session or no profile yet: the form then starts empty. */
export async function loadFormValues(): Promise<FormValues | null> {
  const loaded = await loadPlanForm();
  return loaded?.values ?? null;
}

/** Loads the student's saved plan values along with updated_at for wizard draft staleness checks. */
export async function loadPlanForm(): Promise<LoadedPlanForm | null> {
  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data: p } = await db.from("profiles").select("*").eq("user_id", auth.user.id).maybeSingle();
  if (!p) return null;
  const { data: tests } = await db.from("test_scores").select("test_type, status, overall").eq("profile_id", p.id);
  const sat = tests?.find((x) => x.test_type === "sat");
  const english = tests?.find((x) => x.test_type === "ielts" || x.test_type === "toefl");

  return {
    updatedAt: typeof p.updated_at === "string" ? p.updated_at : null,
    values: {
      firstName: text(p.first_name),
      citizenship: text(p.citizenship),
      residenceCountry: text(p.residence_country),
      graduationYear: text(p.graduation_year),
      entryYear: text(p.entry_year),
      majorGroup: text(p.major),
      secondMajorGroup: text(p.second_major),
      diplomaType: text(p.diploma_type),
      gpaValue: num(p.gpa_value),
      gpaScale: text(p.gpa_scale),
      satStatus: text(sat?.status ?? "not_taken"),
      satScore: sat?.status === "taken" ? num(sat.overall) : "",
      englishTest: text(english?.test_type ?? "none"),
      englishStatus: text(english?.status ?? "not_taken"),
      englishScore: english?.status === "taken" ? num(english.overall) : "",
      budgetAmount: num(p.budget_amount),
      budgetCurrency: text(p.budget_currency),
      fundingNeed: text(p.funding_need),
      wantedCountries: p.wanted_countries ?? [],
      avoidedCountries: p.avoided_countries ?? [],
    },
  };
}
