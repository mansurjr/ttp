// Turns engine results into card text (spec 2.4 screen). No math here: the numbers come from src/logic.
import { nm } from "@/content/next-move";
import { money } from "@/lib/format";
import type { Change, ConfirmedFact, FundingOption } from "@/logic/opportunities";

export interface PathContext {
  /** Names of the countries the student chose, in their order. */
  wanted: string[];
}

export function actionText(change: Change): string {
  switch (change.kind) {
    case "sat": return nm.action.sat(change.to);
    case "ielts": return nm.action.ielts(change.to);
    case "country": return nm.action.country(change.name);
    case "year": return nm.action.year(change.to);
    case "major": return nm.action.major(nm.major(change.to));
  }
}

export function nowTarget(change: Change, ctx: PathContext): { label: string; now: string; target: string } {
  switch (change.kind) {
    case "sat": return { label: nm.field.sat, now: String(change.from), target: String(change.to) };
    case "ielts": return { label: nm.field.ielts, now: change.from.toFixed(1), target: change.to.toFixed(1) };
    case "country": return { label: nm.field.countries, now: ctx.wanted.length ? ctx.wanted.join(", ") : nm.anyCountry, target: `+ ${change.name}` };
    case "year": return { label: nm.field.year, now: String(change.from), target: String(change.to) };
    case "major": return { label: nm.field.major, now: nm.major(change.from), target: nm.major(change.to) };
  }
}

/** Honest text for a path that opens nothing (spec 2.4). */
export function nothingText(change: Change): string {
  switch (change.kind) {
    case "sat": return nm.nothing.sat(change.to - change.from);
    case "ielts": return nm.nothing.ielts((change.to - change.from).toFixed(1));
    case "country": return nm.nothing.country(change.name);
    case "year": return nm.nothing.year(change.to);
    case "major": return nm.nothing.major(nm.major(change.to));
  }
}

/** On a score path the changed score is a target, not a score the student has (spec 2.4: no promises). */
export function confirmedText(fact: ConfirmedFact, change: Change): string {
  switch (fact.code) {
    case "sat_minimum": return nm.confirmedFact.sat_minimum(fact.minimum, fact.have, change.kind === "sat");
    case "sat_range": return nm.confirmedFact.sat_range(fact.low, fact.high, fact.have, change.kind === "sat");
    case "sat_optional": return nm.confirmedFact.sat_optional;
    case "english_minimum": return nm.confirmedFact.english_minimum(fact.test, fact.minimum, fact.have, change.kind === "ielts" && fact.test === "ielts");
  }
}

/** Policy money and competitive money are always named apart (spec 2.4 done-when 6). */
export function fundingText(option: FundingOption): string {
  const what = option.kind === "fixed"
    ? nm.funding.fixed(option.cents != null ? money(option.cents) : null)
    : nm.funding[option.kind];
  return `${what}, ${nm.funding.certainty[option.certainty]}`;
}

export const isScorePath = (change: Change): change is Extract<Change, { kind: "sat" | "ielts" }> => change.kind === "sat" || change.kind === "ielts";
