// Countries for the plan form and every page that names a country. Pure: codes and text in, results out.
// Any country is allowed (user decision, 19 Dec 2026), so a code is valid when it is in the full ISO list.
import { COUNTRY_NAMES } from "@/content/countries";

export interface CountryOption {
  code: string;
  name: string;
}

const CODE = /^[A-Z]{2}$/;

/** True for an ISO 3166-1 alpha-2 code from our list ("BR"), false for anything else ("br", "XX", "OTHER"). */
export function isCountryCode(value: unknown): value is string {
  return typeof value === "string" && CODE.test(value) && Object.hasOwn(COUNTRY_NAMES, value);
}

/** "BR" -> "Brazil". An unknown code stays as it is, so nothing is ever blank. */
export function countryName(code: string): string {
  const upper = code.trim().toUpperCase();
  return Object.hasOwn(COUNTRY_NAMES, upper) ? COUNTRY_NAMES[upper] : upper;
}

/** Every country, A to Z by name. */
export const ALL_COUNTRIES: readonly CountryOption[] = Object.entries(COUNTRY_NAMES)
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/**
 * The countries that match what the student typed, for the searchable list. A match is at the start of the
 * name or of a word in it ("kor" finds North Korea and South Korea), without case or accents ("cote" finds
 * Côte d'Ivoire), or the exact code ("us"). Names that start with the text come first.
 */
export function searchCountries(query: string, list: readonly CountryOption[] = ALL_COUNTRIES): CountryOption[] {
  const q = fold(query);
  if (!q) return [...list];
  const starts: CountryOption[] = [];
  const words: CountryOption[] = [];
  for (const country of list) {
    const name = fold(country.name);
    if (name.startsWith(q) || country.code.toLowerCase() === q) starts.push(country);
    else if (name.split(/[\s\-(),.']+/).some((word) => word.startsWith(q))) words.push(country);
  }
  return [...starts, ...words];
}
