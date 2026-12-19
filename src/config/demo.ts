// The demo student (spec 9.1). Fictional student, real universities, prices and dates.
// Each visitor gets a private copy (spec F1), so two judges cannot break each other's data.
export const DEMO_PROFILE = {
  first_name: "Demo student (fictional)",
  citizenship: "UZ",
  residence_country: "UZ",
  birth_year: 2009,
  graduation_year: 2027,
  entry_year: 2027,
  gpa_value: 4.8,
  gpa_scale: "5",
  diploma_type: "national",
  major: "computer_science",
  second_major: "computer_science",
  budget_amount: 3000,
  budget_currency: "USD",
  funding_need: "nearly_full",
  wanted_countries: ["US", "HK", "AE"],
  avoided_countries: [] as string[],
  onboarding_step: 4,
  is_demo_copy: true,
} as const;

export const DEMO_TESTS = [
  { test_type: "sat", status: "taken", overall: 1480, score_scale: "400-1600" },
  { test_type: "ielts", status: "taken", overall: 7.5, score_scale: "0-9" },
] as const;
