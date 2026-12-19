// MVP scope (spec 1.5). Adding a country later = data + one line here, no code changes.

export const SUPPORTED_CITIZENSHIPS = ["UZ", "KZ", "KG", "TJ", "TM"] as const;
export type SupportedCitizenship = (typeof SUPPORTED_CITIZENSHIPS)[number];

export const BUDGET_CURRENCIES = ["UZS", "KZT", "KGS", "TJS", "TMT", "USD"] as const;
export type BudgetCurrency = (typeof BUDGET_CURRENCIES)[number];

// TMT has no official rate feed we can reach (spec 1.5): Turkmen students enter the budget in USD until it is checked.
export const CURRENCIES_WITHOUT_RATE: readonly BudgetCurrency[] = ["TMT"];

export const INTERFACE_LANGUAGES = ["en"] as const; // "uz" and "ru" come next (F19)

export function isSupportedCitizenship(code: string): code is SupportedCitizenship {
  return (SUPPORTED_CITIZENSHIPS as readonly string[]).includes(code);
}

// The budget currency a student from each country most likely thinks in (form default only).
// Turkmen students start in USD, because TMT has no official rate yet.
export const HOME_CURRENCY: Record<SupportedCitizenship, BudgetCurrency> = { UZ: "UZS", KZ: "KZT", KG: "KGS", TJ: "TJS", TM: "USD" };

// Countries offered in "Where do you want to study?" (spec F3). Names are in src/content/start.ts.
export const DESTINATION_COUNTRIES = ["US", "GB", "CA", "DE", "NL", "IT", "TR", "KR", "JP", "CN", "HK", "SG", "MY", "AE", "SA", "AU"] as const;

// Years a new student can choose to start (the form's schema allows 2026 to 2030).
export const ENTRY_YEARS = [2027, 2028, 2029, 2030] as const;
