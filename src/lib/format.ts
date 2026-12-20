// Display helpers. Money comes in whole US cents (spec 4.5).
import { t } from "@/content/en";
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

/**
 * A cost or gap when some costs may not be published (spec F6): "at least $42,000".
 * "at least $0" says nothing, so a zero becomes words. sentence = the value is words, shown smaller.
 * short: the table form, for narrow cells.
 */
export function partialRange(range: Range, complete: boolean, short = false): { text: string; sentence: boolean } {
  if (complete) return { text: moneyRange(range), sentence: false };
  if (range.high === 0) return { text: short ? t.xray.zeroKnownShort : t.xray.zeroKnown, sentence: !short };
  return { text: `${t.xray.atLeast} ${moneyRange(range)}`, sentence: false };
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
