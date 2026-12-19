// Finds university names in a draft (spec 2.6 Step 1: "This essay is for HKUST, but it names NYU Abu Dhabi", and
// "One statement goes to all your choices. Do not name a university."). Pure: the names come from the service.
import type { Span } from "./essay-text";

export interface NamedUniversity {
  /** Our database ID, or null for a well-known university that is not in our data. */
  id: string | null;
  name: string;
}

interface NameEntry extends NamedUniversity {
  /** The words as they must appear in the draft. */
  pattern: string;
  re: RegExp;
}

export interface NameIndex {
  entries: NameEntry[];
}

/**
 * Short names students use for well-known universities worldwide. Only names that are not also everyday words or
 * places: "Brown", "Rice", "Duke", "Columbia" or "Cambridge" alone would mark colors, food and cities, so only their
 * full names count. The key is the full name used in messages.
 */
export const COMMON_SHORT_NAMES: Record<string, string[]> = {
  "Massachusetts Institute of Technology": ["MIT"],
  "Harvard University": ["Harvard"],
  "Stanford University": ["Stanford"],
  "Yale University": ["Yale"],
  "Princeton University": ["Princeton"],
  "California Institute of Technology": ["Caltech"],
  "University of Pennsylvania": ["UPenn"],
  "University of Chicago": ["UChicago"],
  "Cornell University": ["Cornell"],
  "Dartmouth College": ["Dartmouth"],
  "Carnegie Mellon University": ["Carnegie Mellon", "CMU"],
  "Johns Hopkins University": ["Johns Hopkins"],
  "University of California, Berkeley": ["UC Berkeley"],
  "University of California, Los Angeles": ["UCLA"],
  "Georgia Institute of Technology": ["Georgia Tech"],
  "New York University": ["NYU"],
  "NYU Abu Dhabi": ["NYUAD", "New York University Abu Dhabi"],
  "University of Oxford": ["Oxford University"],
  "University of Cambridge": ["Cambridge University"],
  "Imperial College London": ["Imperial College"],
  "University College London": ["UCL"],
  "London School of Economics and Political Science": ["LSE", "London School of Economics"],
  "ETH Zurich": ["ETH Zürich"],
  "École Polytechnique Fédérale de Lausanne": ["EPFL"],
  "National University of Singapore": ["NUS"],
  "Nanyang Technological University": ["NTU Singapore"],
  "Tsinghua University": ["Tsinghua"],
  "Peking University": ["PKU"],
  "The University of Hong Kong": ["HKU"],
  "The Chinese University of Hong Kong": ["CUHK"],
  "The Hong Kong University of Science and Technology (HKUST)": ["HKUST"],
  "Korea Advanced Institute of Science and Technology": ["KAIST"],
  "King Abdullah University of Science and Technology": ["KAUST"],
  "King Fahd University of Petroleum and Minerals (KFUPM)": ["KFUPM"],
  "Mohamed bin Zayed University of Artificial Intelligence (MBZUAI)": ["MBZUAI"],
  "Khalifa University": [],
  "Nazarbayev University": [],
  "McGill University": ["McGill"],
  "University of Toronto": ["UofT", "U of T"],
  "University of British Columbia": ["UBC"],
  "Seoul National University": ["SNU"],
  "Yonsei University": ["Yonsei"],
  "Waseda University": ["Waseda"],
  "Keio University": ["Keio"],
  "Bocconi University": ["Bocconi"],
  "Delft University of Technology": ["TU Delft"],
  "Technical University of Munich": ["TU Munich", "TUM"],
  "KU Leuven": [],
  "Sciences Po": [],
};

/** "The X" and "X (ABC)" are the same university as "X" and "ABC". */
function variants(name: string): string[] {
  const out = new Set<string>([name.trim()]);
  const short = name.match(/\(([^)]+)\)\s*$/)?.[1]?.trim();
  const base = name.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (short) out.add(short);
  if (base) out.add(base);
  for (const v of [...out]) if (/^the\s+/i.test(v)) out.add(v.replace(/^the\s+/i, ""));
  return [...out].filter((v) => v.length >= 2);
}

/** The name for a short message: "HKUST" for "The Hong Kong University of Science and Technology (HKUST)". */
export function shortUniversityName(name: string): string {
  return name.match(/\(([^)]+)\)\s*$/)?.[1]?.trim() || name.trim();
}

const comparable = (name: string) =>name.toLowerCase().replace(/^the\s+/, "").replace(/\s*\([^)]*\)\s*$/, "").trim();

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, (ch) => `\\${ch}`);

/** The words, not inside a longer word. */
const wholeWords = (words: string, flags: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(words)}(?![\\p{L}\\p{N}])`, flags);

/**
 * Names of 3 or more words ("University of Michigan") match in any case. Shorter names and short forms must keep
 * their capitals, so "an American university" is not "American University" and "mit" is not "MIT".
 */
function entry(u: NamedUniversity, pattern: string): NameEntry {
  const caseSensitive = pattern.trim().split(/\s+/).length < 3;
  return { ...u, pattern, re: wholeWords(pattern, caseSensitive ? "gu" : "giu") };
}

export function buildNameIndex(universities: readonly NamedUniversity[]): NameIndex {
  const entries: NameEntry[] = [];
  const known = new Map<string, NamedUniversity>();
  for (const u of universities) {
    known.set(comparable(u.name), u);
    for (const v of variants(u.name)) entries.push(entry(u, v));
  }
  for (const [full, shorts] of Object.entries(COMMON_SHORT_NAMES)) {
    const u = known.get(comparable(full)) ?? { id: null, name: full };
    for (const v of new Set([...variants(full), ...shorts])) entries.push(entry(u, v));
  }
  // Longest first, so "NYU Abu Dhabi" is found before "NYU".
  return { entries: entries.sort((a, b) => b.pattern.length - a.pattern.length) };
}

export interface NameHit extends NamedUniversity {
  /** Every place the university is named. */
  spans: Span[];
}

/** Every way the university's own name can be written: a mention of these is not another university. */
function ownNames(u: NamedUniversity): string {
  const shorts = Object.entries(COMMON_SHORT_NAMES).find(([full]) => comparable(full) === comparable(u.name))?.[1] ?? [];
  return [...variants(u.name), ...shorts].map((v) => v.toLowerCase()).join(" | ");
}

/**
 * Universities named in the text, except `forUniversity` and names that are part of its own name ("NYU" in an
 * essay for NYU Abu Dhabi). A place covered by a longer name is not counted again.
 */
export function findUniversityNames(text: string, index: NameIndex, forUniversity: NamedUniversity | null): NameHit[] {
  const own = forUniversity ? ownNames(forUniversity) : "";
  const isOwn = (e: NameEntry) =>
    forUniversity != null &&
    ((forUniversity.id != null && e.id === forUniversity.id) ||
      comparable(e.name) === comparable(forUniversity.name) ||
      wholeWords(e.pattern.toLowerCase(), "u").test(own));

  const taken: Span[] = [];
  const overlaps = (s: Span) => taken.some((t) => s.start < t.end && t.start < s.end);
  const hits = new Map<string, NameHit>();
  for (const e of index.entries) {
    for (const m of text.matchAll(e.re)) {
      const span = { start: m.index, end: m.index + m[0].length };
      if (overlaps(span)) continue;
      taken.push(span);
      if (isOwn(e)) continue;
      const key = e.id ?? `name:${comparable(e.name)}`;
      const hit = hits.get(key) ?? { id: e.id, name: e.name, spans: [] };
      hits.set(key, { ...hit, spans: [...hit.spans, span] });
    }
  }
  // In the order the draft names them.
  return [...hits.values()]
    .map((h) => ({ ...h, spans: [...h.spans].sort((a, b) => a.start - b.start) }))
    .sort((a, b) => a.spans[0].start - b.spans[0].start);
}
