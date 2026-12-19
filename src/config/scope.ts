// Scope (spec 1.5). Spec 1.5 starts with five citizenships; the app is open to students from every country
// instead (user decision, 19 Dec 2026), so citizenship is checked against the full ISO list (src/logic/countries.ts).

export const BUDGET_CURRENCIES = ["UZS", "KZT", "KGS", "TJS", "TMT", "USD"] as const;
export type BudgetCurrency = (typeof BUDGET_CURRENCIES)[number];

// TMT has no official rate feed we can reach (spec 1.5): Turkmen students enter the budget in USD until it is checked.
export const CURRENCIES_WITHOUT_RATE: readonly BudgetCurrency[] = ["TMT"];

export const INTERFACE_LANGUAGES = ["en"] as const; // "uz" and "ru" come next (F19)

// The budget currency a student from some countries most likely thinks in (form default only, USD otherwise).
export const HOME_CURRENCY: Partial<Record<string, BudgetCurrency>> = { UZ: "UZS", KZ: "KZT", KG: "KGS", TJ: "TJS" };

// Countries offered in "Where do you want to study?" (spec F3). Names are in src/content/countries.ts.
export const DESTINATION_COUNTRIES = ["US", "GB", "CA", "DE", "NL", "IT", "TR", "KR", "JP", "CN", "HK", "SG", "MY", "AE", "SA", "AU"] as const;

// Years a new student can choose to start (the form's schema allows 2026 to 2030).
export const ENTRY_YEARS = [2027, 2028, 2029, 2030] as const;
