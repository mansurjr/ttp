import { describe, expect, it } from "vitest";
import { budgetCurrencies, homeCurrency } from "./currency";

describe("budgetCurrencies", () => {
  it("is USD plus every currency with a saved rate, USD first, then A to Z", () => {
    expect(budgetCurrencies({ USD: 1, UZS: 12650, EUR: 0.92, BRL: 5.4 })).toEqual(["USD", "BRL", "EUR", "UZS"]);
  });

  it("skips a rate that is zero, not a number or not a currency code", () => {
    expect(budgetCurrencies({ USD: 1, TMT: 0, XYZ: Number.NaN, eur: 0.9, GBP: -1 })).toEqual(["USD"]);
    expect(budgetCurrencies({})).toEqual(["USD"]);
  });
});

describe("homeCurrency", () => {
  const currencies = ["USD", "EUR", "KZT", "UZS"];

  it("starts with the home currency only when it has a rate", () => {
    expect(homeCurrency("UZ", currencies)).toBe("UZS");
    expect(homeCurrency("DE", currencies)).toBe("EUR");
    expect(homeCurrency("BR", currencies)).toBe("USD"); // no BRL rate in this list
  });

  it("uses USD for an unknown country", () => {
    expect(homeCurrency("XX", currencies)).toBe("USD");
  });
});
