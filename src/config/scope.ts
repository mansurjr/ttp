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
