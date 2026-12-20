"use client";

import { createContext, use, type ReactNode } from "react";
import { USD, type DisplayCurrency } from "@/lib/format";

// Scope the selection to the current page so editing a plan also updates previously saved answers.
const CurrencyContext = createContext(USD);

export function CurrencyProvider({ currency, children }: { currency: DisplayCurrency; children: ReactNode }) {
  return <CurrencyContext value={currency}>{children}</CurrencyContext>;
}

export function useCurrency() {
  return use(CurrencyContext);
}
