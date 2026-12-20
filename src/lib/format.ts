// Display helpers. Money comes in whole US cents (spec 4.5).
import { t } from "@/content/en";
import type { Range } from "@/logic/funding";

export interface DisplayCurrency {
  code: string;
  unitsPerUsd: number;
  rateDate: string | null;
}

export const USD: DisplayCurrency = { code: "USD", unitsPerUsd: 1, rateDate: null };

// Display only. Matching, filtering and saved answers always use the original USD cents (spec 4.5).
export function currencyFor(code: string | undefined, rates: Record<string, number>, dates: Record<string, string> = {}): DisplayCurrency {
  if (!code || code === "USD" || !/^[A-Z]{3}$/.test(code)) return USD;
  const rate = rates[code];
  if (!Number.isFinite(rate) || rate <= 0) return USD;
  return { code, unitsPerUsd: rate, rateDate: dates[code] ?? null };
}

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** An explicit ISO code distinguishes other dollars from USD, even on a narrow card. */
export function currencyAmount(amount: number, code: string): string {
  if (amount > 0 && amount < 1) return code === "USD" ? "<$1" : `<${code} 1`;
  const value = whole.format(amount);
  return code === "USD" ? `$${value}` : `${code} ${value}`;
}

/** Round large USD estimates to $100 (spec 5.2). Keep smaller fees and convert before rounding. */
export function money(cents: number, currency = USD): string {
  const amount = currency.code === "USD" && cents >= 100_000
    ? Math.round(cents / 10_000) * 100
    : cents * currency.unitsPerUsd / 100;
  return currencyAmount(amount, currency.code);
}

export function moneyRange(range: Range, currency = USD): string {
  const low = money(range.low, currency);
  const high = money(range.high, currency);
  return low === high ? low : `${low} to ${high}`;
}

/**
 * A cost or gap when some costs may not be published (spec F6): "at least $42,000".
 * "at least $0" says nothing, so a zero becomes words. sentence = the value is words, shown smaller.
 * short: the table form, for narrow cells.
 */
export function partialRange(range: Range, complete: boolean, short = false, currency = USD): { text: string; sentence: boolean } {
  if (complete) return { text: moneyRange(range, currency), sentence: false };
  if (range.high === 0) return { text: t.xray.zeroKnown(money(0, currency), short), sentence: !short };
  return { text: `${t.xray.atLeast} ${moneyRange(range, currency)}`, sentence: false };
}

/** "17:00:00" + "Asia/Dubai" reads as "17:00 Dubai time". Short codes such as "HKT" stay as they are. */
export function deadlineTime(time: string, zone: string | null): string {
  const city = zone?.includes("/") ? zone.split("/").pop()?.replace(/_/g, " ") : null;
  const place = city ? t.zoneTime(city) : zone;
  return place ? `${time.slice(0, 5)} ${place}` : time.slice(0, 5);
}

export function date(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** "12,345": a whole number with thousands separators, the same everywhere. */
export const number = (value: number) => value.toLocaleString("en-US");

/** "1 plan", "2,417 universities": a count with the right word. */
export const plural = (count: number, one: string, many: string) => `${number(count)} ${count === 1 ? one : many}`;

const SHORT_DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-20" -> "20 Dec" (UTC), for chart axes and tooltips. */
export const shortDay = (iso: string) => SHORT_DAY.format(new Date(`${iso}T00:00:00Z`));
