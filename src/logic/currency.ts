// Budget currencies (spec 4.5, F3). Pure: saved rates in, the currencies a family budget can use out.
// Students come from every country (user decision, 19 Dec 2026), so the list follows the saved official rates
// instead of a fixed set: a budget in a currency without a rate could not be compared with any cost.
// No Zod here: the plan form (a Client Component) imports this file.
import { HOME_CURRENCY } from "@/config/currencies";

const CODE = /^[A-Z]{3}$/;

/** USD plus every currency with a saved official rate, USD first, then A to Z. A rate of 0 or less is not a rate. */
export function budgetCurrencies(rates: Record<string, number>): string[] {
  const withRate = Object.entries(rates)
    .filter(([code, rate]) => code !== "USD" && CODE.test(code) && Number.isFinite(rate) && rate > 0)
    .map(([code]) => code);
  return ["USD", ...withRate.sort()];
}

/** The currency the form starts with for a country: its home currency when we have a rate for it, else USD. */
export function homeCurrency(country: string, currencies: readonly string[]): string {
  const home = HOME_CURRENCY[country];
  return home && currencies.includes(home) ? home : "USD";
}
