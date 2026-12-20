// Questions about a country with no checked universities (user report, 20 Dec 2026): the advisor answered "Turkey is
// not in our checked data yet" and then added an HKUST card, a roadmap and simulations nobody asked for. Code now
// spots these questions before any AI call and gives one plain answer (Layer 2 beside the system prompt, like
// topic.ts). Conservative: it answers only when every country the student wants to study in is uncovered, and it
// skips a country the student only comes from or lives in ("I'm from Turkey").
import { COUNTRY_NAMES } from "@/content/countries";
import { countryName } from "@/logic/countries";

/**
 * Other names students use for a country: local names (Uzbek, Russian, Turkish, German), common typos, cities and
 * well-known universities. Left out on purpose: words with another meaning ("us", Georgia, Jordan) and Cambridge
 * alone (MIT's city). England, Wales and Korea are in SPECIAL_TERMS because of New England, New South Wales and
 * North Korea.
 */
const ALIASES: Record<string, readonly string[]> = {
  TR: ["turkiye", "turkiya", "turkiyada", "turky", "turkie", "istanbul", "ankara", "izmir", "metu", "bilkent", "bogazici", "koc university", "sabanci"],
  US: ["usa", "u.s.", "u.s", "u.s.a.", "u.s.a", "united states of america"],
  GB: ["uk", "u.k.", "u.k", "britain", "britian", "great britain", "untied kingdom", "scotland", "london", "oxford", "ingiltere", "angliya"],
  AE: ["uae", "emirates", "dubai", "abu dhabi", "sharjah"],
  SA: ["saudi", "ksa", "riyadh", "jeddah", "dhahran"],
  KR: ["seoul", "koreya", "kaist", "postech"],
  NL: ["holland", "netherland", "the netherlands", "amsterdam"],
  CZ: ["czechia", "czech republic", "prague"],
  DE: ["deutschland", "almanya", "germaniya", "germnay", "gemany", "germay", "berlin", "munich"],
  FR: ["paris", "sorbonne"],
  JP: ["tokyo", "yaponiya"],
  CN: ["beijing", "shanghai", "xitoy"],
  CA: ["kanada", "toronto", "vancouver", "montreal"],
  AU: ["sydney", "melbourne"],
  RU: ["rossiya", "moscow"],
  IT: ["milan", "milano", "politecnico", "rome"],
  CH: ["zurich", "eth zurich"],
  ES: ["madrid", "barcelona"],
  MY: ["kuala lumpur"],
  QA: ["doha"],
  HU: ["budapest"],
  PL: ["warsaw"],
};

/**
 * Adjectives count only right before a word for a university ("Turkish universities"), never "I am Turkish" and never
 * a language ("English programs" are taught in English, anywhere).
 */
const ADJECTIVES: Record<string, readonly string[]> = {
  TR: ["turkish"], US: ["american"], GB: ["british"], DE: ["german"], FR: ["french"], IT: ["italian"],
  ES: ["spanish"], NL: ["dutch"], CH: ["swiss"], SE: ["swedish"], CA: ["canadian"], AU: ["australian"], JP: ["japanese"],
  CN: ["chinese"], KR: ["korean"], RU: ["russian"], PL: ["polish"], HU: ["hungarian"], CZ: ["czech"], AT: ["austrian"],
  IE: ["irish"], MY: ["malaysian"], SG: ["singaporean"], AE: ["emirati"], SA: ["saudi"], QA: ["qatari"], IN: ["indian"],
  KZ: ["kazakh"], UZ: ["uzbek"], FI: ["finnish"], NO: ["norwegian"], DK: ["danish"], BE: ["belgian"], PT: ["portuguese"],
  HK: ["hong kong"], EG: ["egyptian"], PK: ["pakistani"], AZ: ["azerbaijani"], KG: ["kyrgyz"], TJ: ["tajik"],
};

/** A country name that is also a common word or a US state: never enough on its own. */
const AMBIGUOUS = new Set(["GE", "JO", "TD", "NE", "GU", "PR"]);

const PLACE_WORD = "(universit(?:y|ies)|colleges?|campus(?:es)?|unis?)";
/**
 * "from Turkey", "I live in Turkey", "staying in Germany now", "from Tashkent, Uzbekistan": where the student (or
 * someone they know) is, not where they want to study.
 */
const HOME_BEFORE =
  /(\bfrom|\blives? (?:in|at)|\bliving (?:in|at)|\blived in|\bstay(?:s|ing)? in|\bwork(?:s|ing)? in|\bcurrently in|\bborn in|\bcitizen of|\bcitizenship of|\bresident of|\bnational of|\bpassport (?:from|of)|\bi am in|\bi'm in|\bim in|\bbased in)\s+(?:the\s+)?(?:[a-z]+,\s*)?$/;
/** "My brother studies at a Korean university": someone else's school, not a question about where to apply. */
const RELATIVE_BEFORE =
  /\b(?:my|our|his|her|their)\s+(?:brother|sister|friend|cousin|mother|father|mom|mum|dad|parents?|family|relatives?|uncle|aunt)\b[^.?!,;]{0,40}$/;
/** "my Russian university": the student's current school. */
const POSSESSIVE_BEFORE = /\b(?:my|our)\s+$/;

const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Never right after "new ": New Mexico is a US state, and "guinea" inside Papua New Guinea is not Guinea.
const word = (text: string) => `(?<!new )(?<![a-z])${escape(text)}(?![a-z])`;

interface Term { code: string; pattern: RegExp; adjective: boolean }

/**
 * Names that need more than a word match. "America" alone is the US, but not Latin, South, North or Central America.
 * "US" counts in capitals (in destinationCountries) or as "the US". Not New England, New South Wales or North Korea.
 * Cambridge only as the university.
 */
const SPECIAL_TERMS: readonly Term[] = [
  { code: "US", pattern: /(?<!(?:latin|south|north|central) )(?<![a-z])america(?![a-z])/g, adjective: false },
  { code: "US", pattern: /(?<![a-z])the us(?![a-z])/g, adjective: false },
  { code: "GB", pattern: /(?<!new )(?<![a-z])england(?![a-z])/g, adjective: false },
  { code: "GB", pattern: /(?<!new south )(?<![a-z])wales(?![a-z])/g, adjective: false },
  { code: "GB", pattern: /(?<![a-z])(?:cambridge universit(?:y|ies)|university of cambridge)(?![a-z])/g, adjective: false },
  { code: "KR", pattern: /(?<!north )(?<![a-z])korea(?![a-z])/g, adjective: false },
];

const TERMS: readonly Term[] = [
  ...SPECIAL_TERMS,
  ...Object.entries(COUNTRY_NAMES).map(([code, name]) => ({ code, pattern: new RegExp(word(fold(name)), "g"), adjective: false })),
  ...Object.entries(ALIASES).flatMap(([code, names]) => names.map((name) => ({ code, pattern: new RegExp(word(name), "g"), adjective: false }))),
  ...Object.entries(ADJECTIVES).flatMap(([code, names]) =>
    names.map((name) => ({ code, pattern: new RegExp(`${word(name)}\\s+${PLACE_WORD}(?![a-z])`, "g"), adjective: true }))),
];

/**
 * The countries the student asks to study in, by ISO code, in the order they appear. A name right after "from" or
 * "live in" is where the student is, so it does not count. Ambiguous names count only with a place word next to them.
 */
export function destinationCountries(question: string): string[] {
  const text = fold(question);
  const found: { code: string; at: number }[] = [];
  for (const match of question.matchAll(/(?<![A-Za-z])US(?![A-Za-z])/g)) found.push({ code: "US", at: match.index ?? 0 });
  for (const term of TERMS) {
    for (const match of text.matchAll(term.pattern)) {
      const at = match.index ?? 0;
      const before = text.slice(Math.max(0, at - 60), at);
      if (RELATIVE_BEFORE.test(before)) continue;
      if (term.adjective ? POSSESSIVE_BEFORE.test(before) : HOME_BEFORE.test(before)) continue;
      if (AMBIGUOUS.has(term.code) && !new RegExp(`^\\s+${PLACE_WORD}`).test(text.slice(at + match[0].length))) continue;
      found.push({ code: term.code, at });
    }
  }
  const codes: string[] = [];
  for (const { code } of found.sort((a, b) => a.at - b.at)) if (!codes.includes(code)) codes.push(code);
  return codes;
}

/**
 * The countries to answer "not in our checked data yet" for, or null when the advisor should answer as usual:
 * no study country named, or at least one named country has checked universities (then the AI compares them).
 */
export function uncoveredCountries(question: string, covered: ReadonlySet<string>): string[] | null {
  const asked = destinationCountries(question);
  if (!asked.length || asked.some((code) => covered.has(code))) return null;
  return asked;
}

const listNames = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** The plain answer for countries without checked universities: what we do not know, and what we do cover today. */
export function coverageAnswer(asked: readonly string[], covered: ReadonlySet<string>, text: {
  notCovered: (names: string, many: boolean) => string;
  coveredToday: (names: string) => string;
}): string {
  const coveredNames = [...covered].map(countryName).sort((a, b) => a.localeCompare(b, "en"));
  const first = text.notCovered(listNames(asked.map(countryName)), asked.length > 1);
  return coveredNames.length ? `${first} ${text.coveredToday(listNames(coveredNames))}` : first;
}
