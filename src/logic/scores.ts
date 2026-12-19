// Scores (spec 4.2 to 4.4). Pure code. Weights and thresholds live in src/config/settings.ts.
// The score shows fit, never a chance of admission (spec F5).

import {
  DATA_CONFIDENCE, FUNDING_CERTAINTY, LEVEL_ADMIT_RATE, MATCH_WEIGHTS, PROVISIONAL_MONEY_SCORE, READINESS_SCORE, STUDIES_SCORE,
} from "@/config/settings";

type Certainty = keyof typeof FUNDING_CERTAINTY;
type Level = "ambitious" | "target" | "more_accessible";

export function matchScore(parts: { money: number; studies: number; program: number; preferences: number; readiness: number }): { exact: number; shown: number } {
  const w = MATCH_WEIGHTS;
  const sum = parts.money * w.money + parts.studies * w.studies + parts.program * w.program + parts.preferences * w.preferences + parts.readiness * w.readiness;
  const exact = Math.round(sum * 100) / 100; // removes floating-point noise, e.g. 92.25000000000001
  return { exact, shown: Math.round(exact) };
}

/** SAT against the published middle 50% range, or against a published minimum. */
export function satScore(sat: number, published: { rangeLow?: number; rangeHigh?: number; minimum?: number }): number {
  const s = STUDIES_SCORE;
  const { rangeLow, rangeHigh, minimum } = published;
  if (rangeLow != null && rangeHigh != null) {
    if (sat > rangeHigh) return s.aboveRange;
    if (sat < rangeLow) return s.belowRange;
    if (rangeHigh === rangeLow) return s.insideHigh;
    return s.insideLow + ((s.insideHigh - s.insideLow) * (sat - rangeLow)) / (rangeHigh - rangeLow);
  }
  if (minimum != null) {
    if (sat >= minimum + s.minimumMargin) return s.wellAboveMinimum;
    return sat >= minimum ? s.meetsMinimum : s.belowRange;
  }
  throw new Error("satScore needs a published range or minimum");
}

/** English test score (IELTS band) against the published minimum. */
export function englishScore(ielts: number, minimum: number): number {
  const s = STUDIES_SCORE;
  if (ielts >= minimum + s.englishMargin) return s.wellAboveMinimum;
  return ielts >= minimum ? s.meetsMinimum : s.belowRange;
}

/** Average of the checks we have data for. Unknown checks are skipped; none at all = 60. */
export function studiesScore(checks: number[]): number {
  if (!checks.length) return STUDIES_SCORE.noChecks;
  return checks.reduce((a, b) => a + b, 0) / checks.length;
}

export function readinessScore(input: { daysToDeadline: number | null; missingRequired: number }): number {
  const r = READINESS_SCORE;
  const base = input.daysToDeadline == null ? r.unknown : (r.steps.find((step) => input.daysToDeadline! >= step.minDays)?.points ?? r.steps.at(-1)!.points);
  return Math.max(0, base - r.perMissingItem * input.missingRequired);
}

/**
 * Money score (spec 4.3): 100 × (A + (B − A) × certainty), with
 * A = budget ÷ cost and B = (budget + possible funding) ÷ cost, not more than 1.
 * Use the high end of a cost range (HKUST in spec 5.2 gives 41 only this way).
 */
export function moneyScore(input: {
  yearlyCost: number;
  budget: number;
  possibleFunding: number;
  certainty: Certainty;
  costConfirmed: boolean;
  tuitionWaivedOtherCostsUnknown?: boolean;
}): { score: number; provisional: boolean } {
  if (input.tuitionWaivedOtherCostsUnknown) return { score: PROVISIONAL_MONEY_SCORE, provisional: true };

  let score: number;
  if (input.yearlyCost <= 0 || input.budget >= input.yearlyCost) {
    score = 100;
  } else {
    const a = input.budget / input.yearlyCost;
    const b = Math.min(1, (input.budget + input.possibleFunding) / input.yearlyCost);
    score = Math.round(100 * (a + (b - a) * FUNDING_CERTAINTY[input.certainty]));
  }
  if (!input.costConfirmed) return { score: Math.min(score, PROVISIONAL_MONEY_SCORE), provisional: true };
  return { score, provisional: false };
}

const LEVELS: Level[] = ["more_accessible", "target", "ambitious"];

/** Level (spec 4.4). Rankings are never used here. */
export function level(input: {
  admitRate: number | null;
  highlySelective?: boolean;
  satBelowRange?: boolean;
  needsFunding?: boolean;
  fundingCertainty?: Certainty;
}): { level: Level; lowData: boolean } {
  let start: number;
  let lowData = false;
  if (input.highlySelective || (input.admitRate != null && input.admitRate < LEVEL_ADMIT_RATE.ambitiousBelow)) start = 2;
  else if (input.admitRate == null) {
    start = 1;
    lowData = true;
  } else start = input.admitRate > LEVEL_ADMIT_RATE.moreAccessibleAbove ? 0 : 1;

  let harder = 0;
  if (input.satBelowRange) harder++;
  // Getting in and getting in with money are two different things.
  if (input.needsFunding && input.fundingCertainty === "competitive") harder++;
  return { level: LEVELS[Math.min(2, start + harder)], lowData };
}

export function dataConfidence(input: { verified: number; total: number }): "high" | "medium" | "low" {
  if (!input.total) return "low";
  const share = input.verified / input.total;
  if (share >= DATA_CONFIDENCE.high) return "high";
  return share >= DATA_CONFIDENCE.medium ? "medium" : "low";
}
