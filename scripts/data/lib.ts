// Shared helpers for the data scripts. Every script writes JSON files that mirror the
// database tables (supabase/migrations), so `load-db.ts` can insert them as they are.

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const REPO_DIR = process.cwd();
// Big raw files and generated data live outside the repo (they are not committed).
export const DATA_DIR = resolve(process.env.DATA_DIR ?? resolve(REPO_DIR, "../data"));
export const ONEPREP_FILE = resolve(process.env.ONEPREP_FILE ?? resolve(REPO_DIR, "../universities.json"));

export const paths = {
  scorecardInstitutions: resolve(DATA_DIR, "raw/Most-Recent-Cohorts-Institution.csv"),
  scorecardFieldsOfStudy: resolve(DATA_DIR, "raw/Most-Recent-Cohorts-Field-of-Study.csv"),
  scorecardOut: resolve(DATA_DIR, "official/scorecard.json"),
  checkedOut: resolve(DATA_DIR, "official/checked.json"),
  ratesOut: resolve(DATA_DIR, "official/exchange_rates.json"),
  stagingOut: resolve(DATA_DIR, "staging/oneprep_institutions.json"),
  gapReport: resolve(DATA_DIR, "reports/data-gaps.md"),
};

export const today = (): string => new Date().toISOString().slice(0, 10);

// Stable UUIDs (version 5 style), so running a script twice gives the same IDs.
export function stableId(...parts: (string | number)[]): string {
  const hash = createHash("sha1").update(parts.join("|")).digest("hex");
  const variant = ((parseInt(hash[16], 16) & 0x3) | 0x8).toString(16);
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-5${hash.slice(13, 16)}-${variant}${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// For matching names between data sets: "The University of X - Main Campus" → "university of x".
export function nameKey(text: string): string {
  return slugify(text)
    .replace(/-main-campus$|-campus$/g, "")
    .replace(/^the-/, "")
    .replace(/-/g, " ")
    .trim();
}

export function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 1));
}

export function readJson<T>(path: string): T | null {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : null;
}

export function writeText(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

// Scorecard uses "NULL" and "PrivacySuppressed" for missing values.
export function num(value: string | undefined | null): number | null {
  if (value == null || value === "" || value === "NULL" || value === "PrivacySuppressed") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** A website from Scorecard, or null. Scorecard writes missing links as "NA", "NULL" or empty. */
export function cleanUrl(value: string | undefined | null): string | null {
  if (!value || value === "NA" || value === "NULL") return null;
  return /^https?:\/\//.test(value) ? value : `https://${value}`;
}

// Scorecard lists US territories and freely associated states as "states".
const NON_STATE_COUNTRIES: Record<string, string> = {
  PR: "Puerto Rico", GU: "Guam", VI: "U.S. Virgin Islands", AS: "American Samoa",
  MP: "Northern Mariana Islands", FM: "Micronesia", MH: "Marshall Islands", PW: "Palau",
};

export function countryFromState(state: string): { code: string; name: string } {
  const name = NON_STATE_COUNTRIES[state];
  return name ? { code: state, name } : { code: "US", name: "United States" };
}

// ---- Table row types (same columns as the migrations) ----

export type SourceStatus = "verified" | "last_cycle" | "unverified" | "not_confirmed";

export interface SourceRow {
  id: string;
  url: string;
  page_title: string | null;
  publisher: string | null;
  is_official: boolean;
  academic_year: string | null;
  status: SourceStatus;
  checked_on: string;
  checked_by: string;
  note: string | null;
}

export interface UniversityRow {
  id: string;
  slug: string;
  name: string;
  country_code: string;
  country: string;
  city: string | null;
  region: string | null;
  type: "public" | "private_nonprofit" | "private_for_profit" | "unknown" | null;
  website: string | null;
  admissions_url: string | null;
  net_price_calculator_url: string | null;
  admit_rate: number | null;
  admit_rate_source_id: string | null;
  highly_selective: boolean | null;
  highly_selective_source_id: string | null;
  data_tier: "checked" | "official_bulk";
  scorecard_unitid: number | null;
}

export interface ProgramRow {
  id: string;
  university_id: string;
  name: string;
  degree_level: "bachelor" | "master" | "phd" | "foundation" | "other";
  major_group: string | null;
  cip_code: string | null;
  language: string | null;
  duration_years: number | null;
  source_id: string | null;
}

export interface RequirementRow {
  id: string;
  university_id: string;
  program_id: string | null;
  type: string;
  policy: "required" | "recommended" | "considered" | "optional" | "not_used" | "unknown";
  minimum: number | null;
  range_low: number | null;
  range_high: number | null;
  range_is_derived: boolean;
  accepted_diplomas: string[] | null;
  rule: Record<string, unknown> | null;
  source_id: string | null;
}

export interface DeadlineRow {
  id: string;
  university_id: string;
  program_id: string | null;
  entry_year: number | null;
  round: string;
  kind: "application" | "aid" | "opens";
  date: string;
  year_confirmed: boolean;
  time: string | null;
  timezone: string | null;
  source_id: string | null;
}

export interface CostRow {
  id: string;
  university_id: string;
  program_id: string | null;
  category: string;
  phase: "yearly" | "arrival";
  applies_to_years: number[] | null;
  amount_min: number | null;
  amount_max: number | null;
  currency: string;
  payment_frequency: "once" | "monthly" | "semester" | "yearly" | null;
  payment_timing: string | null;
  is_mandatory: boolean;
  academic_year: string | null;
  note: string | null;
  source_id: string | null;
}

export interface ScholarshipRow {
  id: string;
  university_id: string | null;
  name: string;
  organization: string | null;
  type: string | null;
  covers: string[];
  amount_kind: "fixed" | "full_tuition" | "full_need" | null;
  amount_max: number | null;
  currency: string | null;
  duration_years: number | null;
  renewal_type: "one_time" | "renewable" | "conditional" | "unknown";
  renewal_conditions: string | null;
  combine_rule: "can" | "cannot" | "limit" | "unknown";
  cannot_combine_with: string[] | null;
  combine_limit_amount: number | null;
  payment_timing: string | null;
  certainty: "policy" | "competitive" | "unclear";
  citizenship_rule: "all" | "listed" | "not_confirmed";
  eligible_citizenships: string[] | null;
  obligations: string | null;
  rules: Record<string, unknown> | null;
  deadline: string | null;
  application_needed: boolean | null;
  partner_university_ids: string[] | null;
  source_id: string | null;
}

export interface ApplicationPartRow {
  id: string;
  university_id: string;
  part: string;
  status: "required" | "recommended" | "optional" | "not_stated";
  count: number | null;
  limit_value: number | null;
  limit_unit: "words" | "characters" | null;
  required_topics: string[] | null;
  source_id: string | null;
}

export interface ExchangeRateRow {
  currency: string;
  rate_date: string;
  units_per_usd: number;
  kind: "official" | "peg";
  source_url: string;
}

export interface Dataset {
  generated_at: string;
  sources: SourceRow[];
  universities: UniversityRow[];
  programs: ProgramRow[];
  requirements: RequirementRow[];
  deadlines: DeadlineRow[];
  costs: CostRow[];
  scholarships: ScholarshipRow[];
  application_parts: ApplicationPartRow[];
}

export function emptyDataset(): Dataset {
  return {
    generated_at: new Date().toISOString(),
    sources: [],
    universities: [],
    programs: [],
    requirements: [],
    deadlines: [],
    costs: [],
    scholarships: [],
    application_parts: [],
  };
}

// Puts hand-checked data on top of bulk official data. For a checked university:
// - its own fields (admit rate, tier, links) replace the bulk ones;
// - if it has any checked costs, all bulk costs are dropped (so nothing is counted twice);
// - a checked requirement replaces the bulk requirement of the same type;
// - programs, deadlines, scholarships and parts are added.
export function mergeDatasets(bulk: Dataset, checked: Dataset): Dataset {
  const checkedById = new Map(checked.universities.map((u) => [u.id, u]));
  const hasCheckedCosts = new Set(checked.costs.map((c) => c.university_id));
  const checkedReqTypes = new Set(checked.requirements.map((r) => `${r.university_id}|${r.type}`));

  return {
    generated_at: new Date().toISOString(),
    sources: [...bulk.sources, ...checked.sources],
    universities: [
      ...bulk.universities.filter((u) => !checkedById.has(u.id)),
      ...checked.universities.map((u) => {
        const b = bulk.universities.find((x) => x.id === u.id);
        return b ? { ...b, ...u, region: u.region ?? b.region, net_price_calculator_url: b.net_price_calculator_url } : u;
      }),
    ],
    programs: [...bulk.programs, ...checked.programs],
    requirements: [
      ...bulk.requirements.filter((r) => !checkedReqTypes.has(`${r.university_id}|${r.type}`)),
      ...checked.requirements,
    ],
    deadlines: [...bulk.deadlines, ...checked.deadlines],
    costs: [...bulk.costs.filter((c) => !hasCheckedCosts.has(c.university_id)), ...checked.costs],
    scholarships: [...bulk.scholarships, ...checked.scholarships],
    application_parts: [...bulk.application_parts, ...checked.application_parts],
  };
}

// CIP 2-digit families (US classification) → our major groups.
const CIP_GROUPS: Record<string, string> = {
  "11": "computer_science",
  "14": "engineering",
  "15": "engineering_technology",
  "27": "mathematics",
  "26": "biology",
  "40": "physical_sciences",
  "41": "science_technology",
  "30": "interdisciplinary",
  "45": "social_sciences",
  "52": "business",
  "51": "health",
  "42": "psychology",
  "04": "architecture",
  "09": "communication",
  "13": "education",
  "16": "languages",
  "23": "english",
  "24": "liberal_arts",
  "38": "philosophy",
  "50": "arts",
  "54": "history",
  "22": "law",
  "03": "environment",
  "01": "agriculture",
};

export function majorGroupFromCip(cip: string): string {
  return CIP_GROUPS[cip.padStart(4, "0").slice(0, 2)] ?? "other";
}
