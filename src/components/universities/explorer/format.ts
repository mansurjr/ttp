// Display text for the Explorer (spec F21). Formatting only: the numbers come from src/logic/explorer.ts.
// Unknown values become "Not confirmed", never 0 (spec 1.6 rule 2).
import { ut } from "@/content/universities";
import { currencyAmount, moneyRange, USD } from "@/lib/format";
import { EXPLORER } from "@/config/settings";
import { admitPercent, nameWords, type ExplorerFilters, type ExplorerItem, type FilterKey } from "@/logic/explorer";
import { humanize, label, originalRange, publishedPrice } from "../format";

const e = ut.explorer;

export interface Stat {
  value: string;
  /** A few words shown with the label, for example the deadline's round. */
  note?: string;
  /** Extra detail on hover, for example the original currency. */
  title?: string;
  known: boolean;
}

const notConfirmed: Stat = { value: ut.page.notConfirmed, known: false };

const shortDates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// The URL stores a USD threshold so sharing a filter never changes the set of schools.
export const tuitionLimit = (wholeDollars: number, currency = USD) =>
  currencyAmount(wholeDollars * currency.unitsPerUsd, currency.code);

export const shortDate = (iso: string) => shortDates.format(new Date(`${iso}T00:00:00Z`));

/** Two letters for the logo placeholder: "Massachusetts Institute of Technology" -> "MI". */
export function initials(name: string): string {
  const letters = nameWords(name).slice(0, 2).map((w) => [...w][0]).join("");
  return (letters || [...name.trim()][0] || "?").toUpperCase();
}

export const majorLabel = (code: string) => ut.majors[code] ?? humanize(code);

export function admitStat(item: ExplorerItem): Stat {
  const percent = admitPercent(item);
  if (percent == null) return notConfirmed;
  return { value: `${percent.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`, known: true };
}

export function tuitionStat(item: ExplorerItem, rates: Record<string, number>, rateDates: Record<string, string> = {}, currency = USD): Stat {
  if (item.tuitionWaived) return { value: e.waived, title: e.waivedTitle, known: true };
  const tuition = item.tuition;
  if (!tuition) return notConfirmed;
  const { original, usdCents } = tuition;
  const published = originalRange(original.amountMin, original.amountMax, original.currency);
  const year = original.year ? e.details.tuitionYear(original.year) : undefined;
  if (original.currency === currency.code) {
    const value = publishedPrice(original.amountMin, original.amountMax, original.currency, { currency, rates });
    return value ? { value, title: year, known: true } : notConfirmed;
  }
  if (!usdCents) return { ...notConfirmed, title: e.details.noRate };
  const value = moneyRange(usdCents, currency);
  const conversions = [original.currency, currency.code].filter((code) => code !== "USD").map((code) => {
    const rate = code === currency.code ? currency.unitsPerUsd : rates[code];
    if (!(rate > 0) || !Number.isFinite(rate)) return null;
    const when = code === currency.code ? currency.rateDate : rateDates[code];
    return e.exchange(rate.toLocaleString("en-US", { maximumFractionDigits: 4 }), code, when ? shortDate(when) : null);
  });
  if (conversions.includes(null)) return { ...notConfirmed, title: e.details.noRate };
  return { value: e.approx(value), title: e.convertedTitle(value, published, original.year, conversions.join(", ")), known: true };
}

export function satStat(item: ExplorerItem): Stat {
  const policy = item.satPolicy === "unknown" ? null : label(ut.sat, item.satPolicy);
  if (item.sat) return { value: `${item.sat.low}–${item.sat.high}`, title: policy ?? undefined, known: true };
  if (item.satMinimum != null) return { value: e.satOrMore(item.satMinimum), title: policy ?? undefined, known: true };
  return policy ? { value: policy, known: true } : notConfirmed;
}

/** The round is written next to the date (spec F21: "5 Jan 2027 (regular)"), not only on hover. */
export function deadlineStat(item: ExplorerItem): Stat {
  const next = item.nextDeadline;
  if (!next) return notConfirmed;
  return { value: shortDate(next.date), note: label(ut.rounds, next.round), known: true };
}

// ---- Filter labels ----

export interface FilterLabels {
  countries: { code: string; name: string }[];
}

const percentRange = (f: ExplorerFilters) => e.filters.percentRange(f.admit.min, f.admit.max);
const satRange = (f: ExplorerFilters) => e.filters.satRange(f.sat.min, f.sat.max);

export const admitValueText = (f: ExplorerFilters) =>
  f.admit.min <= EXPLORER.admitPercent.min && f.admit.max >= EXPLORER.admitPercent.max ? e.filters.all : percentRange(f);
export const satValueText = (f: ExplorerFilters) =>
  f.sat.min <= EXPLORER.sat.min && f.sat.max >= EXPLORER.sat.max ? e.filters.all : satRange(f);
export const tuitionValueText = (max: number | null, currency = USD) => (max == null ? e.filters.all : e.filters.upTo(tuitionLimit(max, currency)));

/** Short words for one active filter, for the removable chips above the list. */
export function filterChipLabel(key: FilterKey, f: ExplorerFilters, labels: FilterLabels, currency = USD): string {
  switch (key) {
    case "q": return e.chips.search(f.q);
    case "country": return e.chips.country(labels.countries.find((c) => c.code === f.country)?.name ?? f.country ?? "");
    case "major": return e.chips.major(majorLabel(f.major ?? ""));
    case "satOptional": return e.quick.satOptional;
    case "admit": return e.chips.admit(percentRange(f));
    case "sat": return e.chips.sat(satRange(f));
    case "tuitionMax": return tuitionValueText(f.tuitionMax, currency);
    case "closingSoon": return e.quick.closingSoon;
    case "bestFunding": return e.quick.bestFunding;
  }
}
