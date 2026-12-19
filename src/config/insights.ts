// Insights dashboard settings (spec 1.7). Product settings, not statistics.

/** A group with fewer students than this is hidden, so no single student can be picked out. */
export const INSIGHTS_MIN_GROUP = 3;

/** Upper bounds of the family budget ranges, in US dollars per year. */
export const INSIGHTS_BUDGET_BOUNDS_USD = [5000, 10000, 20000, 40000] as const;

/** Days shown in the daily activity chart. */
export const INSIGHTS_DAYS = 14;
