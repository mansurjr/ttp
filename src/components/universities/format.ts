// Display helpers for university facts. Formatting only: no money math here (spec 1.6 rule 1).
import { ut } from "@/content/universities";

/** An amount in its original currency, as published (spec F6: show the original currency). */
export function originalAmount(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

/** A published range stays a range (spec F6). */
export function originalRange(min: number | null, max: number | null, currency: string): string {
  const low = min ?? max;
  const high = max ?? min;
  if (low == null || high == null) return ut.page.notConfirmed;
  return low === high ? originalAmount(low, currency) : `${originalAmount(low, currency)} to ${originalAmount(high, currency)}`;
}

/** "early_decision_1" -> "Early decision 1", when we have no label for a code. */
export function humanize(code: string): string {
  const text = code.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function label(map: Record<string, string>, code: string | null | undefined): string {
  if (!code) return ut.page.notConfirmed;
  return map[code] ?? humanize(code);
}

