// Product settings, not statistics (spec 4.2, 4.3, 2.4, 6.6). One place, so they are easy to change.

export const MATCH_WEIGHTS = { money: 0.35, studies: 0.3, program: 0.15, preferences: 0.1, readiness: 0.1 } as const;

export const FUNDING_CERTAINTY = { policy: 0.9, competitive: 0.5, unclear: 0.2, none: 0 } as const;

// Money score is capped and labelled "Provisional" when the full cost is not confirmed.
export const PROVISIONAL_MONEY_SCORE = 80;

// Degree length when the program does not say (spec 2.5 year-by-year view).
export const DEFAULT_DEGREE_YEARS = 4;

export const DATA_CONFIDENCE = { high: 0.8, medium: 0.5 } as const;

// Studies part of the match score (spec 4.2). "Inside the range" goes in a straight line from 70 to 100.
export const STUDIES_SCORE = {
  aboveRange: 100, insideLow: 70, insideHigh: 100, belowRange: 40,
  minimumMargin: 100, wellAboveMinimum: 100, meetsMinimum: 85,
  englishMargin: 0.5, noChecks: 60,
} as const;

// Readiness part (spec 4.2): days to the deadline → points, then minus points for each missing required item.
export const READINESS_SCORE = {
  steps: [{ minDays: 90, points: 100 }, { minDays: 30, points: 80 }, { minDays: 14, points: 60 }, { minDays: 0, points: 30 }],
  unknown: 50,
  perMissingItem: 10,
} as const;

export const LEVEL_ADMIT_RATE = { ambitiousBelow: 0.2, moreAccessibleAbove: 0.5 } as const;

export const OPPORTUNITY_ENGINE = {
  // Score paths need time before the deadline (spec 2.4 step 8). IELTS results come within days, the SAT takes longer.
  minDaysForScorePath: { sat: 45, ielts: 30 },
  effortPoints: { addCountry: 1, sat25: 1, sat50: 2, ielts05: 2, relatedMajor: 2, sat100: 3, nextYear: 3 },
} as const;

export const ROADMAP_DAYS_BEFORE_DEADLINE = { recommendationLetters: 45, essayFirstDraft: 30, essayFeedback: 21, essayFinal: 7 } as const;

export const AI_LIMITS = {
  toolCallsPerQuestion: 6,
  questionsPerDay: 20,
  timeoutMs: 45_000,
  essayChecksPerDay: 10,
  activityChecksPerDay: 40,
  applicationChecksPerDay: 5,
} as const;

// A university's data counts as "checked" only in this tier (see supabase/migrations/0001).
export const MATCHING_DATA_TIER = "checked";

// University Explorer (spec F21). Slider bounds are what the filter panel offers; a range at its full bounds
// means "no filter", so universities without data stay in the list.
export const EXPLORER = {
  pageSize: 25,
  /** The list only changes when the import script runs, so the server keeps it in memory this long. */
  indexTtlMs: 10 * 60_000,
  /** "Closing soon" quick list: an open application deadline within this many days. */
  closingSoonDays: 60,
  admitPercent: { min: 0, max: 100, step: 1 },
  sat: { min: 400, max: 1600, step: 10 },
  tuitionUsd: { min: 0, max: 100_000, step: 1_000 },
  searchMaxLength: 100,
  /** Search also finds majors, but only from this many letters, so "ar" does not match every arts program. */
  majorSearchMinLength: 3,
  /** Wait this long after the last keystroke or slider move before the list reloads. */
  debounceMs: 300,
} as const;

/** "How it compares" medians cover every university, so they are rebuilt only this often. */
export const BENCHMARKS_CACHE_HOURS = 6;
export const STUDIO = { draftMaxWords: 1200, draftMaxChars: 30_000, shortAnswerMaxWords: 100, longSentenceWords: 35, repeatedWordMin: 4, sameSentenceMinWords: 6, iStartShare: 0.3, checkCacheHours: 24 } as const; // Essay Studio (spec 2.6): drafts up to 1,200 words, short answers, style numbers of the code checks, unsaved check memory

// Advisor actions (user request, 20 Dec 2026): the advisor proposes changes, the student applies each one.
export const ADVISOR_ACTIONS = {
  /** Most changes one tool call may propose, so one answer never floods the chat with cards. */
  maxPerCall: 6,
  taskTitleMaxChars: 200,
  /** Tasks the advisor reads about the student, open ones first. */
  maxTasksRead: 40,
} as const;

/** "This week's plan": the open tasks code puts first, and what counts as "this week". */
export const WEEK_PLAN = { size: 3, days: 7 } as const;

/** Interview practice: questions per session, answer length, and AI checks a day. */
export const INTERVIEW = { questionsPerSession: 5, answerMinWords: 25, answerMaxWords: 300, checksPerDay: 20 } as const;

/** Public live numbers page: refreshed at most once a minute, sign-ups of the last two weeks. */
export const LIVE_STATS = { ttlMs: 60_000, days: 14 } as const;
