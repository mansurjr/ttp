// Scope (spec 1.5). Spec 1.5 starts with five citizenships; the app is open to students from every country
// instead (user decision, 19 Dec 2026), so citizenship is checked against the full ISO list (src/logic/countries.ts).

// Budget currencies are USD plus every currency with a saved official rate (budgetCurrencies in
// src/logic/currency.ts), not a fixed list: a currency without a rate could not be compared (spec 4.5).
// The home currency per country is in src/config/currencies.ts.

export const INTERFACE_LANGUAGES = ["en"] as const; // "uz" and "ru" come next (F19)

// Countries offered in "Where do you want to study?" (spec F3). Names are in src/content/countries.ts.
export const DESTINATION_COUNTRIES = ["US", "GB", "CA", "DE", "NL", "IT", "TR", "KR", "JP", "CN", "HK", "SG", "MY", "AE", "SA", "AU"] as const;

// Years a new student can choose to start (the form's schema allows 2026 to 2030).
export const ENTRY_YEARS = [2027, 2028, 2029, 2030] as const;
