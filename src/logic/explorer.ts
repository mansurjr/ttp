// University Explorer (spec F21): turns database rows into list items, then filters, sorts and pages them.
// Pure code: data in, result out. Missing data stays missing, never 0 (spec 1.6 rule 2).
// No rankings and no admission chance anywhere (spec F21 "How we use rankings", spec 1.6 rule 3).
// No Zod here: Client Components import this file. The URL is read in explorer-params.ts (server only).
import { EXPLORER, MATCHING_DATA_TIER } from "@/config/settings";
import { toUsdCents, type Range } from "./funding";

// ---- Items ----

export const SCHOOL_TYPES = ["public", "private_nonprofit", "private_for_profit"] as const;
export type SchoolType = (typeof SCHOOL_TYPES)[number];
export type SatPolicy = "required" | "recommended" | "considered" | "optional" | "not_used" | "unknown";
export const FUNDING_KINDS = ["policy", "competitive", "unclear"] as const;
export type FundingKind = (typeof FUNDING_KINDS)[number];

export interface ExplorerItem {
  id: string;
  slug: string;
  name: string;
  country: string;
  countryCode: string;
  city: string | null;
  tier: "checked" | "official_bulk";
  type: SchoolType | null;
  /** Published admit rate for all applicants, above 0 and up to 1. Not a personal chance (spec 1.6 rule 3). */
  admitRate: number | null;
  /** null = tuition not published. usdCents is null when we have no saved rate for the currency. */
  tuition: {
    usdCents: Range | null;
    /** As published, in the university's currency (spec F6: always show the original currency). */
    original: { amountMin: number; amountMax: number; currency: string; year: string | null; sourceId: string | null };
  } | null;
  /** Tuition waived by policy, with the source of the waiver (spec F4: every fact keeps its source). */
  tuitionWaived: { sourceId: string | null } | null;
  /** Published middle 50% of admitted students. */
  sat: { low: number; high: number } | null;
  satMinimum: number | null;
  satPolicy: SatPolicy;
  majorGroups: string[];
  /** Bachelor's programs. */
  programCount: number;
  /** The next application deadline that is still open, preferring rounds that are not binding. */
  nextDeadline: { date: string; round: string; sourceId: string | null } | null;
  website: string | null;
  /** https link to the logo image, or null: the row then shows the initials. */
  logo: string | null;
  /** Hand-checked universities only: bulk data has no award data. */
  funding: { kind: FundingKind; coversLiving: boolean } | null;
}

/** One university as the Explorer reads it (columns of supabase/migrations/0001). */
export interface ExplorerRow {
  id: string;
  slug: string;
  name: string;
  country: string;
  country_code: string;
  city: string | null;
  data_tier: string;
  type: string | null;
  website: string | null;
  logo_url?: string | null;
  admit_rate: number | null;
  costs: { category: string; amount_min: number | null; amount_max: number | null; currency: string; academic_year: string | null; payment_frequency: string | null; source_id: string | null }[];
  requirements: { type: string; policy: string; minimum: number | null; range_low: number | null; range_high: number | null }[];
  deadlines: { kind: string; date: string; round: string; source_id: string | null }[];
  programs: { major_group: string | null }[];
  scholarships: { type: string | null; certainty: string; covers: string[]; amount_kind: string | null; source_id: string | null }[];
}

const PER_YEAR: Record<string, number> = { yearly: 1, semester: 2, monthly: 12 };
const SAT_POLICIES: SatPolicy[] = ["required", "recommended", "considered", "optional", "not_used", "unknown"];
/** Spec F21 "Best funding": policy-based funding first, then competitive, then unclear. */
const FUNDING_ORDER: Record<FundingKind, number> = { policy: 0, competitive: 1, unclear: 2 };
const LIVING_COVERS = ["housing", "food", "stipend"];

const isOneOf = <T extends string>(list: readonly T[], value: string | null): value is T => value != null && (list as readonly string[]).includes(value);

/** Early decision is usually a binding promise to attend (spec 6.4 rule 6), so it is never the list's default. */
export const isBindingRound = (round: string) => round.startsWith("early_decision");

function tuitionOf(costs: ExplorerRow["costs"], rates: Record<string, number>): ExplorerItem["tuition"] {
  // Yearly amounts only: one-time payments are not tuition per year.
  const rows = costs.flatMap((c) => {
    const perYear = PER_YEAR[c.payment_frequency ?? "yearly"];
    const low = c.amount_min ?? c.amount_max;
    const high = c.amount_max ?? c.amount_min;
    return c.category === "tuition" && perYear && low != null && high != null ? [{ ...c, low: low * perYear, high: high * perYear }] : [];
  });
  if (!rows.length) return null;
  // Several tuition rows (for example per program) become one range in the first row's currency.
  const { currency, academic_year, source_id } = rows[0];
  const same = rows.filter((c) => c.currency === currency);
  const amountMin = Math.min(...same.map((c) => c.low));
  const amountMax = Math.max(...same.map((c) => c.high));
  const usdCents = currency === "USD" || rates[currency]
    ? { low: toUsdCents(amountMin, currency, rates), high: toUsdCents(amountMax, currency, rates) }
    : null;
  return { usdCents, original: { amountMin, amountMax, currency, year: academic_year, sourceId: source_id } };
}

function fundingOf(row: ExplorerRow): ExplorerItem["funding"] {
  if (row.data_tier !== MATCHING_DATA_TIER) return null;
  const awards = row.scholarships.filter((s): s is typeof s & { certainty: FundingKind } => isOneOf(FUNDING_KINDS, s.certainty));
  if (!awards.length) return null;
  const kind = awards.reduce<FundingKind>((best, s) => (FUNDING_ORDER[s.certainty] < FUNDING_ORDER[best] ? s.certainty : best), "unclear");
  const coversLiving = awards.some((s) => s.certainty === kind && (s.amount_kind === "full_need" || s.covers.some((c) => LIVING_COVERS.includes(c))));
  return { kind, coversLiving };
}

type DeadlineRow = ExplorerRow["deadlines"][number];
const soonest = (list: DeadlineRow[]) => list.reduce<DeadlineRow | null>((best, d) => (!best || d.date < best.date ? d : best), null);

/**
 * The deadline the list shows: the soonest open round that is not binding, like spec F21's
 * "5 Jan 2027 (regular)" for NYU Abu Dhabi. A binding round only when no other round is open.
 * The university page lists every round.
 */
function nextDeadlineOf(deadlines: DeadlineRow[], today: string): DeadlineRow | null {
  const open = deadlines.filter((d) => d.kind === "application" && d.date >= today);
  return soonest(open.filter((d) => !isBindingRound(d.round))) ?? soonest(open);
}

export function toExplorerItem(row: ExplorerRow, rates: Record<string, number>, today: string): ExplorerItem {
  const sat = row.requirements.find((r) => r.type === "sat_total");
  const next = nextDeadlineOf(row.deadlines, today);
  const waiver = row.scholarships.find((s) => s.type === "tuition_waiver");
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    country: row.country,
    countryCode: row.country_code,
    city: row.city,
    tier: row.data_tier === MATCHING_DATA_TIER ? "checked" : "official_bulk",
    type: isOneOf(SCHOOL_TYPES, row.type) ? row.type : null,
    // A 0% rate from bulk data means "no first-year admissions reported", not a real rate (spec 1.6 rule 2).
    admitRate: row.admit_rate != null && row.admit_rate > 0 ? row.admit_rate : null,
    tuition: tuitionOf(row.costs, rates),
    tuitionWaived: waiver ? { sourceId: waiver.source_id } : null,
    sat: sat?.range_low != null && sat.range_high != null ? { low: sat.range_low, high: sat.range_high } : null,
    satMinimum: sat?.minimum ?? null,
    satPolicy: sat && isOneOf(SAT_POLICIES, sat.policy) ? sat.policy : "unknown",
    majorGroups: [...new Set(row.programs.map((p) => p.major_group).filter((g): g is string => !!g))].sort(),
    programCount: row.programs.length,
    nextDeadline: next ? { date: next.date, round: next.round, sourceId: next.source_id } : null,
    website: row.website,
    logo: row.logo_url?.startsWith("https://") ? row.logo_url : null,
    funding: fundingOf(row),
  };
}

/** Published admit rate as a percent with at most one decimal: 0.046 -> 4.6, without float noise. */
export function admitPercent(item: Pick<ExplorerItem, "admitRate">): number | null {
  return item.admitRate == null ? null : Math.round(item.admitRate * 1000) / 10;
}

/** Countries and majors that really exist in the data, for the filter menus. */
export interface ExplorerOptions {
  countries: { code: string; name: string }[];
  majors: string[];
}

export function listOptions(items: ExplorerItem[]): ExplorerOptions {
  const countries = new Map(items.map((i) => [i.countryCode, i.country]));
  return {
    countries: [...countries].map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name, "en")),
    majors: [...new Set(items.flatMap((i) => i.majorGroups))].sort(),
  };
}

// ---- Filters ----

/** Spec F21: "Sort | Deadline (default), tuition, name", plus best funding and acceptance rate. */
export const SORTS = ["deadline", "funding", "name", "admit_asc", "admit_desc", "tuition_asc"] as const;
export type ExplorerSort = (typeof SORTS)[number];
export const SAT_POLICY_FILTERS = ["required", "optional", "not_used"] as const;
export type SatPolicyFilter = (typeof SAT_POLICY_FILTERS)[number];

export interface NumberRange {
  min: number;
  max: number;
}

export interface ExplorerFilters {
  q: string;
  country: string | null;
  major: string | null;
  type: SchoolType | null;
  satPolicy: SatPolicyFilter | null;
  /** Percent, 0 to 100. */
  admit: NumberRange;
  sat: NumberRange;
  /** Whole US dollars per year. null = no limit. */
  tuitionMax: number | null;
  closingSoon: boolean;
  bestFunding: boolean;
  /** null = the visitor did not choose; see effectiveSort. */
  sort: ExplorerSort | null;
  page: number;
}

const ADMIT = EXPLORER.admitPercent;
const SAT = EXPLORER.sat;

export const DEFAULT_FILTERS: ExplorerFilters = {
  q: "", country: null, major: null, type: null, satPolicy: null,
  admit: { min: ADMIT.min, max: ADMIT.max }, sat: { min: SAT.min, max: SAT.max }, tuitionMax: null,
  closingSoon: false, bestFunding: false, sort: null, page: 1,
};

export type FilterKey = "q" | "country" | "major" | "type" | "satPolicy" | "admit" | "sat" | "tuitionMax" | "closingSoon" | "bestFunding";
const FILTER_KEYS: FilterKey[] = ["q", "country", "major", "type", "satPolicy", "admit", "sat", "tuitionMax", "closingSoon", "bestFunding"];

const isFullRange = (range: NumberRange, bounds: NumberRange) => range.min <= bounds.min && range.max >= bounds.max;
const isRange = (value: unknown): value is NumberRange => typeof value === "object" && value !== null && "min" in value;

/**
 * A country or major the data does not have would empty the list and leave its menu blank,
 * so it is dropped like any other bad URL value.
 */
export function withKnownOptions(filters: ExplorerFilters, options: ExplorerOptions): ExplorerFilters {
  const country = filters.country && options.countries.some((c) => c.code === filters.country) ? filters.country : null;
  const major = filters.major && options.majors.includes(filters.major) ? filters.major : null;
  return country === filters.country && major === filters.major ? filters : { ...filters, country, major };
}

export function activeFilterKeys(filters: ExplorerFilters): FilterKey[] {
  return FILTER_KEYS.filter((key) => {
    const value = filters[key];
    const base = DEFAULT_FILTERS[key];
    return isRange(value) && isRange(base) ? value.min !== base.min || value.max !== base.max : value !== base;
  });
}

export function clearFilter(filters: ExplorerFilters, key: FilterKey): ExplorerFilters {
  return { ...filters, [key]: DEFAULT_FILTERS[key], page: 1 };
}

/** "Reset filters" keeps what the visitor searched for. */
export function resetFilters(filters: ExplorerFilters): ExplorerFilters {
  return { ...DEFAULT_FILTERS, q: filters.q };
}

/** Quick lists bring their own order (spec F21), unless the visitor picked one. Deadline is the default. */
export function effectiveSort(filters: ExplorerFilters): ExplorerSort {
  if (filters.sort) return filters.sort;
  if (filters.bestFunding) return "funding";
  return "deadline";
}

// ---- Search ----

const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const lettersOnly = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "");
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Small words that a short name leaves out: Massachusetts Institute of Technology is MIT. */
const SMALL_WORDS = new Set(["of", "the", "and", "at", "for", "in", "de", "la"]);
/** Catch-all major groups: "oth" or "other" must not find almost every university (spec F21 search). */
const UNSEARCHED_MAJORS = new Set(["other"]);

/** The words of a name that count, without a part in brackets. Also used for the logo initials. */
export function nameWords(name: string): string[] {
  return name.replace(/\(.*?\)/g, " ").split(/[\s\-–,&/]+/).filter((w) => w && !SMALL_WORDS.has(w.toLowerCase()));
}

/** "Massachusetts Institute of Technology" -> "mit". */
export function acronym(name: string): string {
  return nameWords(normalize(name)).map((w) => [...w][0]).join("");
}

/**
 * Search by university name, short name, city or major (spec F21), without case or accents.
 * Text matches only at the start of a word, so "mit" finds MIT and Mitchell College but not "Smithfield".
 * Majors match by the words of the label the Major menu shows, passed in as data.
 */
function searchMatcher(q: string, majorLabels: Record<string, string>): ((item: ExplorerItem) => boolean) | null {
  const query = normalize(q.trim());
  if (!query) return null;
  const atWordStart = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(query)}`, "u");
  const short = lettersOnly(query);
  const majorsOn = query.length >= EXPLORER.majorSearchMinLength;
  const majorHits = new Map<string, boolean>();
  const majorMatches = (code: string) => {
    let hit = majorHits.get(code);
    if (hit === undefined) {
      hit = !UNSEARCHED_MAJORS.has(code) && atWordStart.test(normalize(majorLabels[code] ?? code.replace(/_/g, " ")));
      majorHits.set(code, hit);
    }
    return hit;
  };
  return (item) =>
    atWordStart.test(normalize(item.name)) ||
    (item.city != null && atWordStart.test(normalize(item.city))) ||
    (short !== "" && acronym(item.name) === short) ||
    (majorsOn && item.majorGroups.some(majorMatches));
}

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** "Optional" means you can apply without the SAT: optional, considered if sent, or only recommended. */
const SAT_POLICY_GROUPS: Record<SatPolicyFilter, SatPolicy[]> = {
  required: ["required"],
  optional: ["optional", "considered", "recommended"],
  not_used: ["not_used"],
};

/**
 * A range filter at its full bounds is off, so universities without that data stay in the list.
 * Once the visitor narrows it, unknown values are hidden: we cannot say they fit (and they are never 0).
 * majorLabels: the names the Major menu shows, by code, so a search for "Computer science" finds the major.
 */
export function applyFilters(items: ExplorerItem[], filters: ExplorerFilters, today: string, majorLabels: Record<string, string> = {}): ExplorerItem[] {
  const admitOn = !isFullRange(filters.admit, ADMIT);
  const satOn = !isFullRange(filters.sat, SAT);
  const closingBy = addDays(today, EXPLORER.closingSoonDays);
  const matchesSearch = searchMatcher(filters.q, majorLabels);
  return items.filter((item) => {
    if (matchesSearch && !matchesSearch(item)) return false;
    if (filters.country && item.countryCode !== filters.country) return false;
    if (filters.major && !item.majorGroups.includes(filters.major)) return false;
    if (filters.type && item.type !== filters.type) return false;
    if (filters.satPolicy && !SAT_POLICY_GROUPS[filters.satPolicy].includes(item.satPolicy)) return false;
    if (admitOn) {
      const percent = admitPercent(item);
      if (percent == null || percent < filters.admit.min || percent > filters.admit.max) return false;
    }
    if (satOn) {
      // Overlap with the published middle 50%; a published minimum means "minimum or more".
      const low = item.sat?.low ?? item.satMinimum;
      const high = item.sat?.high ?? (item.satMinimum != null ? SAT.max : null);
      if (low == null || high == null || low > filters.sat.max || high < filters.sat.min) return false;
    }
    if (filters.tuitionMax != null && !item.tuitionWaived) {
      const usd = item.tuition?.usdCents;
      if (!usd || usd.high > filters.tuitionMax * 100) return false;
    }
    if (filters.closingSoon) {
      const date = item.nextDeadline?.date;
      if (!date || date < today || date > closingBy) return false;
    }
    if (filters.bestFunding && !item.funding) return false;
    return true;
  });
}

// ---- Sort ----

type Compare = (a: ExplorerItem, b: ExplorerItem) => number;

const byName: Compare = (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" });

/** Known values first, in the given direction; unknown values always last (never sorted as 0). */
function known<T extends number | string>(value: (item: ExplorerItem) => T | null, direction: 1 | -1 = 1): Compare {
  return (a, b) => {
    const x = value(a);
    const y = value(b);
    if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
    return x < y ? -direction : x > y ? direction : 0;
  };
}

const SORT_ORDER: Record<ExplorerSort, Compare[]> = {
  deadline: [known((i) => i.nextDeadline?.date ?? null)],
  funding: [known((i) => (i.funding ? FUNDING_ORDER[i.funding.kind] : null)), known((i) => (i.funding?.coversLiving ? 0 : 1))],
  name: [],
  admit_asc: [known((i) => i.admitRate)],
  admit_desc: [known((i) => i.admitRate, -1)],
  // A tuition waived by policy is the lowest tuition there is; unknown tuition goes last.
  tuition_asc: [known((i) => (i.tuitionWaived ? -1 : i.tuition?.usdCents?.low ?? null))],
};

/**
 * Sorts a copy of the list. With a search, the university whose full or short name is exactly
 * the search comes first in any order: "MIT" puts MIT above Mitchell College.
 */
export function sortItems(items: ExplorerItem[], sort: ExplorerSort, q = ""): ExplorerItem[] {
  const query = normalize(q.trim());
  const short = lettersOnly(query);
  const exact = new Set(query ? items.filter((i) => normalize(i.name) === query || (short !== "" && acronym(i.name) === short)).map((i) => i.id) : []);
  const order = [...(exact.size ? [known((i) => (exact.has(i.id) ? 0 : 1))] : []), ...SORT_ORDER[sort], byName];
  return [...items].sort((a, b) => {
    for (const compare of order) {
      const result = compare(a, b);
      if (result) return result;
    }
    return 0;
  });
}

// ---- Pages ----

export interface ExplorerPage {
  items: ExplorerItem[];
  page: number;
  pages: number;
  total: number;
  /** 1-based positions of the first and last item shown; 0 when the list is empty. */
  from: number;
  to: number;
}

export function paginate(items: ExplorerItem[], page: number, size: number): ExplorerPage {
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Number.isFinite(page) ? Math.min(Math.max(1, Math.floor(page)), pages) : 1;
  const start = (current - 1) * size;
  const shown = items.slice(start, start + size);
  return { items: shown, page: current, pages, total, from: shown.length ? start + 1 : 0, to: start + shown.length };
}

// ---- URL ----

/** The search string for these filters, with only what differs from the defaults (read back by parseFilters). */
export function explorerQuery(filters: ExplorerFilters): string {
  const params = new URLSearchParams();
  const set = (key: string, value: string | number | null | false) => {
    if (value !== null && value !== false && value !== "") params.set(key, String(value));
  };
  set("q", filters.q.trim());
  set("country", filters.country);
  set("major", filters.major);
  set("type", filters.type);
  set("sat", filters.satPolicy);
  set("admitMin", filters.admit.min > ADMIT.min && filters.admit.min);
  set("admitMax", filters.admit.max < ADMIT.max && filters.admit.max);
  set("satMin", filters.sat.min > SAT.min && filters.sat.min);
  set("satMax", filters.sat.max < SAT.max && filters.sat.max);
  set("tuitionMax", filters.tuitionMax);
  set("closing", filters.closingSoon && "1");
  set("funding", filters.bestFunding && "1");
  set("sort", filters.sort);
  set("page", filters.page > 1 && filters.page);
  return params.toString();
}
