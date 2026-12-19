// Display helpers. Money comes in whole US cents (spec 4.5).
import type { Range } from "@/logic/funding";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** Rounded to the nearest $100, because the inputs are estimates (spec 5.2 says "about"). */
export function money(cents: number): string {
  return usd.format(Math.round(cents / 10000) * 100);
}

export function moneyRange(range: Range): string {
  const low = money(range.low);
  const high = money(range.high);
  return low === high ? low : `${low} to ${high}`;
}

export function date(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
