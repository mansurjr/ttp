// The code half of the "one story" check (spec 2.6 Part 4: "dates, roles and numbers agree everywhere", AI and code).
// Code reads only what plain rules can read for sure: "3 years of robotics" when the activity list starts in 2025,
// "since 2021" before the start year, and "founder" or "captain" when the list says "member". The AI finds the rest
// (src/ai/essay-story.ts), and its lines join the code lines here (storyLines).
// Pure: data in, result out.
import { essayLink, type CheckLine, type EssayRef } from "./application-check";
import { sentenceSpans, wordSpans, type SentenceSpan, type Span } from "./essay-text";

/** One row of the student's activity list (activities, spec 7.3). */
export interface CheckActivity {
  id: string;
  name: string;
  role: string | null;
  startDate: string | null;
  endDate: string | null;
}

/** A saved essay: the plain text of each answer of its latest version. */
export interface StoryEssay {
  id: string;
  texts: readonly string[];
}

interface ConflictBase {
  essayId: string;
  answer: number;
  span: Span;
  /** The words of the essay that make the claim, for example "3 years". */
  quote: string;
  activityId: string;
  activity: string;
}

export type StoryConflict =
  | (ConflictBase & { kind: "years"; claimed: number; startYear: number })
  | (ConflictBase & { kind: "since"; claimedYear: number; startYear: number })
  | (ConflictBase & { kind: "role"; essayRole: string; listRole: string });

/** A claim of one sentence, before it is tied to its essay. Omit on each member keeps the kind's own fields. */
type Claim = StoryConflict extends infer C ? (C extends StoryConflict ? Omit<C, "essayId" | "answer"> : never) : never;

/** At most this many code conflicts, so one long essay cannot fill the screen. */
const MAX_CONFLICTS = 6;
const YEAR_MS = 365.25 * 86_400_000;

// Words in activity names that every club has. Only the other words tell which activity a sentence is about.
const GENERIC = new Set(
  ("club team society school high student students group association organization organisation council committee " +
    "program programme project projects member members local city regional national international summer winter " +
    "online youth center centre with from").split(" "),
);

interface NameKeys {
  /** Lower-case words of 4 or more letters, all of which must be in the sentence. */
  words: string[];
  /** Short capital forms such as "MUN" or "AI", matched with their capitals. */
  acronyms: string[];
}

function nameKeys(name: string): NameKeys {
  const tokens = wordSpans(name).map((w) => w.word);
  const words = tokens.map((t) => t.toLowerCase()).filter((t) => t.length >= 4 && !GENERIC.has(t));
  const acronyms = tokens.filter((t) => /^\p{Lu}{2,5}$/u.test(t));
  return { words: [...new Set(words)], acronyms: [...new Set(acronyms)] };
}

/** "robotics" is also "robotic" or "roboticses": plural forms only, so "communication" is not "community". */
const sameWord = (word: string, key: string) => word === key || word === `${key}s` || word === `${key}es` || key === `${word}s`;

/** How many keys of the name the sentence has: 0 when one of them is missing. */
function matchStrength(sentence: SentenceSpan, keys: NameKeys): number {
  if (!keys.words.length && !keys.acronyms.length) return 0;
  const lower = sentence.words.map((w) => w.word.toLowerCase());
  const exact = new Set(sentence.words.map((w) => w.word));
  const hasWords = keys.words.every((k) => lower.some((w) => sameWord(w, k)));
  const hasAcronyms = keys.acronyms.every((a) => exact.has(a));
  return hasWords && hasAcronyms ? keys.words.length + keys.acronyms.length : 0;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, (ch) => `\\${ch}`);

/** true = one sentence of the texts names the activity (all its own words), or the whole name appears as words. */
export function mentionsItem(texts: readonly string[], name: string): boolean {
  const keys = nameKeys(name);
  const whole = name.trim().replace(/\s+/g, " ");
  const wholeRe = whole.length >= 3 ? new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(whole)}(?![\\p{L}\\p{N}])`, "iu") : null;
  return texts.some((text) => wholeRe?.test(text.replace(/\s+/g, " ")) || sentenceSpans(text).some((s) => matchStrength(s, keys) > 0));
}

// ---- What a sentence claims ----

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

// "3 years", "three full years". Not an age ("17 years old"), not a time ago or ahead ("in two years").
const YEARS =
  /(?<!\b(?:in|within|next|after|first)\s)\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\+?\s+(?:full\s+|whole\s+)?years?\b(?!\s+(?:old|ago|later|from\s+now|of\s+age|younger|older))/gi;
// "since 2021", "from 2021", "started in 2021", "In 2021, I joined".
const START_YEAR = [
  /\b(?:since|from)\s+((?:19|20)\d{2})\b/gi,
  /\b(?:started|began|joined|founded|co-founded|launched|created)\b[^.!?]{0,40}?\bin\s+((?:19|20)\d{2})\b/gi,
  /\bin\s+((?:19|20)\d{2}),?\s+I\s+(?:started|began|joined|founded|co-founded|launched|created)\b/gi,
];

const ROLE = "co-?founder|founder|vice[-\\s]president|president|captain|team\\s+leader|leader|head|chair(?:man|woman|person)?|organi[sz]er|director|coordinator|manager|editor[-\\s]in[-\\s]chief";
const ROLE_CLAIMS = [
  /\bI\s+(co-?founded|founded)\b/gi,
  new RegExp(`\\bI\\s+(?:was|am|became|become|served\\s+as|serve\\s+as|worked\\s+as|acted\\s+as|have\\s+been|had\\s+been|was\\s+elected|got\\s+elected)\\s+(?:as\\s+)?(?:the\\s+|a\\s+|an\\s+|its\\s+|our\\s+)?(${ROLE})\\b`, "gi"),
];
/** "As captain, I ..." counts only in a sentence about the student. */
const AS_ROLE = new RegExp(`\\bas\\s+(?:the\\s+|its\\s+|our\\s+)?(${ROLE})\\b`, "gi");
const FIRST_PERSON = /\bI\b/;

const FOUNDER = /found/i;
const LEADING = /found|presid|captain|lead|head|chair|organi[sz]|director|coordinat|manag|editor|officer|secretary|treasurer/i;

function roleWord(raw: string): string {
  const role = raw.toLowerCase().replace(/\s+/g, " ");
  return /found/.test(role) ? (role.startsWith("co") ? "co-founder" : "founder") : role;
}

/** true = the role in the list agrees with the role the essay claims (founder with founder, a lead role with one). */
function roleAgrees(claimed: string, listed: string): boolean {
  return FOUNDER.test(claimed) ? FOUNDER.test(listed) : LEADING.test(listed);
}

function yearsActive(a: CheckActivity, today: string): number | null {
  if (!a.startDate) return null;
  const start = Date.parse(`${a.startDate}T00:00:00Z`);
  const now = Date.parse(`${today}T00:00:00Z`);
  const end = Math.min(a.endDate ? Date.parse(`${a.endDate}T00:00:00Z`) : now, now);
  if (!Number.isFinite(start) || start > now) return null;
  return Math.max(0, end - start) / YEAR_MS;
}

/** The activity a sentence is about: the one with the most matching words. Two equal ones = not clear, none. */
function activityOf(sentence: SentenceSpan, activities: readonly { a: CheckActivity; keys: NameKeys }[]): CheckActivity | null {
  let best: CheckActivity | null = null;
  let bestScore = 0;
  let tie = false;
  for (const { a, keys } of activities) {
    const score = matchStrength(sentence, keys);
    if (score > bestScore) [best, bestScore, tie] = [a, score, false];
    else if (score && score === bestScore) tie = true;
  }
  return tie ? null : best;
}

function claimsIn(sentence: SentenceSpan, a: CheckActivity, today: string): Claim[] {
  const out: Claim[] = [];
  const at = (m: RegExpMatchArray, group = 0) => {
    const start = sentence.start + m.index! + (group ? m[0].indexOf(m[group]) : 0);
    const quote = group ? m[group] : m[0];
    return { span: { start, end: start + quote.length }, quote };
  };
  const base = { activityId: a.id, activity: a.name };
  const startYear = a.startDate ? Number(a.startDate.slice(0, 4)) : null;

  const years = yearsActive(a, today);
  if (years != null && startYear != null) {
    for (const m of sentence.text.matchAll(YEARS)) {
      const claimed = NUMBER_WORDS[m[1].toLowerCase()] ?? Number(m[1]);
      if (claimed >= 1 && claimed > Math.ceil(years)) out.push({ ...base, ...at(m), kind: "years", claimed, startYear });
    }
  }
  if (startYear != null) {
    for (const re of START_YEAR) {
      for (const m of sentence.text.matchAll(re)) {
        const claimedYear = Number(m[1]);
        if (claimedYear < startYear) out.push({ ...base, ...at(m), kind: "since", claimedYear, startYear });
      }
    }
  }
  const listed = a.role?.trim();
  if (listed) {
    const roleMatches = [...ROLE_CLAIMS.flatMap((re) => [...sentence.text.matchAll(re)]), ...(FIRST_PERSON.test(sentence.text) ? [...sentence.text.matchAll(AS_ROLE)] : [])];
    for (const m of roleMatches) {
      const essayRole = roleWord(m[1]);
      if (!roleAgrees(essayRole, listed)) out.push({ ...base, ...at(m, 1), kind: "role", essayRole, listRole: listed });
    }
  }
  return out;
}

/**
 * Places where an essay and the activity list disagree, as far as code can read them: one per essay, activity and
 * kind of claim, in the order of the essays.
 */
export function storyConflicts(essays: readonly StoryEssay[], activities: readonly CheckActivity[], today: string): StoryConflict[] {
  const keyed = activities.map((a) => ({ a, keys: nameKeys(a.name) }));
  const seen = new Set<string>();
  const out: StoryConflict[] = [];
  for (const essay of essays) {
    essay.texts.forEach((text, answer) => {
      for (const sentence of sentenceSpans(text)) {
        const a = activityOf(sentence, keyed);
        if (!a) continue;
        for (const claim of claimsIn(sentence, a, today)) {
          const key = `${essay.id}|${a.id}|${claim.kind}`;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ ...claim, essayId: essay.id, answer });
        }
      }
    });
  }
  return out.slice(0, MAX_CONFLICTS);
}

// ---- The AI lines (src/ai/essay-story.ts) ----

/** What the AI found after the server checks: every quote is in the essay, every item is real. */
export interface StoryFindings {
  contradictions: { id: string; essayId: string; quote: string; text: string }[];
  sameStory: { id: string; essayIds: string[]; text: string }[];
  /** `item` is the name of the activity, honor or project, as the student entered it. */
  notMentioned: { id: string; item: string; text: string }[];
}

const overlaps = (a: string, b: string) => {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x.includes(y) || y.includes(x);
};

/**
 * The AI findings as checklist lines: a contradiction is Fix, the same story twice is Check yourself, an activity
 * that no essay mentions is information only (Check yourself, "that can be fine"). A contradiction that code already
 * found is not listed twice.
 */
export function storyLines(findings: StoryFindings, essays: Readonly<Record<string, EssayRef>>, codeLines: readonly CheckLine[]): CheckLine[] {
  const codeQuotes = codeLines.flatMap((l) => (l.code === "story_years" || l.code === "story_since" || l.code === "story_role" ? [{ id: l.essay.id, quote: l.quote }] : []));

  const contradictions = findings.contradictions.flatMap((c): CheckLine[] => {
    const essay = essays[c.essayId];
    if (!essay || codeQuotes.some((q) => q.id === c.essayId && overlaps(q.quote, c.quote))) return [];
    return [{ id: `ai:${c.id}`, section: "story", status: "fix", link: essayLink(essay), code: "ai_contradiction", essay, text: c.text, quote: c.quote }];
  });
  const twice = findings.sameStory.flatMap((s): CheckLine[] => {
    const refs = s.essayIds.flatMap((id) => essays[id] ?? []);
    if (refs.length < 2) return [];
    return [{ id: `ai:${s.id}`, section: "story", status: "check", link: essayLink(refs[0]), code: "ai_same_story", essays: refs, text: s.text }];
  });
  const notMentioned = findings.notMentioned.map((n): CheckLine => ({
    id: `ai:${n.id}`, section: "story", status: "check", link: { to: "activities" }, code: "ai_not_mentioned", item: n.item, text: n.text,
  }));
  return [...contradictions, ...twice, ...notMentioned];
}
