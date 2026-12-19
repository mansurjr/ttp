// Funding math (spec 4.6). Pure code: data in, result out. No AI, no database.
// All money is in whole US cents (spec 4.5: never floating-point money).
// Ranges: every number has a low and a high side, because sources often give ranges (spec F6).

import { DEFAULT_DEGREE_YEARS } from "@/config/settings";

export type Cents = number;
export interface Range {
  low: Cents;
  high: Cents;
}

export type CostKind =
  | "tuition" | "fees" | "books" | "housing" | "food" | "room_board" | "transport"
  | "personal" | "insurance" | "other";

/** Living costs (spec 2.5 cost groups). A living stipend may pay any of these. */
export const LIVING_COSTS: CostKind[] = ["housing", "food", "room_board", "transport", "personal", "insurance", "other"];

export interface CostLine {
  kind: CostKind;
  low: Cents;
  high: Cents;
  /** Years of the degree this line applies to (1 = first year). Missing = every year. */
  years?: number[];
}

export interface FundingBlock {
  id: string;
  name: string;
  status: "confirmed" | "potential" | "assumed" | "unavailable";
  certainty: "policy" | "competitive" | "unclear";
  /** The cost kinds this money may pay. "any" = family money, savings, flexible grants. */
  covers: CostKind[] | "any";
  amount: { kind: "fixed"; cents: Cents } | { kind: "full_tuition" } | { kind: "full_need" };
  renewal: "one_time" | "renewable" | "conditional" | "unknown";
  firstYear?: number;
  lastYear?: number;
  switchedOn: boolean;
  /** IDs of awards that cannot be held together with this one. */
  cannotCombineWith?: string[];
}

export interface YearResult {
  year: number;
  cost: Range;
  moneyIn: Range;
  gap: Range;
  /** Award money that cannot pay for other costs ("tuition only" larger than tuition). */
  unusable: { blockId: string; amount: Range }[];
  /** Counted this year, but only if a renewal condition is met (spec 2.5: "Conditional"). */
  conditional: string[];
  /** Not counted this year, because renewal is not confirmed (spec 2.5: we never assume renewal). */
  notConfirmed: string[];
}

function conflicts(a: FundingBlock, b: FundingBlock): boolean {
  return (a.cannotCombineWith ?? []).includes(b.id) || (b.cannotCombineWith ?? []).includes(a.id);
}

/** If two awards that cannot be combined are both on, only the later one (the last choice) counts. */
function withoutConflicts(blocks: FundingBlock[]): FundingBlock[] {
  return blocks.filter((block, i) => !blocks.slice(i + 1).some((later) => conflicts(block, later)));
}

/**
 * Like toUsdCents, but null when there is no usable saved rate. Students come from every country (user decision,
 * 19 Dec 2026), so a currency without a rate is normal: it is never a crash and never 0 (spec 1.6 rule 2).
 */
export function toUsdCentsOrNull(amount: number, currency: string, unitsPerUsd: Record<string, number>): Cents | null {
  if (currency === "USD") return Math.round(amount * 100);
  const rate = unitsPerUsd[currency];
  return rate != null && Number.isFinite(rate) && rate > 0 ? Math.round((amount / rate) * 100) : null;
}

export function toUsdCents(amount: number, currency: string, unitsPerUsd: Record<string, number>): Cents {
  if (currency === "USD") return Math.round(amount * 100);
  const rate = unitsPerUsd[currency];
  if (!rate) throw new Error(`No exchange rate for ${currency}`);
  return Math.round((amount / rate) * 100);
}

/** Is this block paid in this year of the degree? We never assume renewal (spec 2.5). */
function paidInYear(block: FundingBlock, year: number): boolean {
  const first = block.firstYear ?? 1;
  const last = block.lastYear ?? Number.POSITIVE_INFINITY;
  if (year < first || year > last) return false;
  if (block.renewal === "one_time" || block.renewal === "unknown") return year === first;
  return true;
}

interface SideResult {
  cost: Cents;
  paid: Cents;
  gap: Cents;
  unusable: Map<string, Cents>;
}

function payOneSide(lines: { kind: CostKind; amount: Cents }[], blocks: FundingBlock[]): SideResult {
  const remaining = new Map<CostKind, Cents>();
  for (const line of lines) remaining.set(line.kind, (remaining.get(line.kind) ?? 0) + line.amount);
  const cost = [...remaining.values()].reduce((a, b) => a + b, 0);
  const tuitionCost = remaining.get("tuition") ?? 0;
  const unusable = new Map<string, Cents>();
  let paid = 0;

  const pay = (kinds: CostKind[], amount: Cents): Cents => {
    let left = amount;
    for (const kind of kinds) {
      const owed = remaining.get(kind) ?? 0;
      const part = Math.min(owed, left);
      if (part > 0) remaining.set(kind, owed - part);
      left -= part;
    }
    paid += amount - left;
    return left;
  };

  // a. Awards with a limit pay first, the most limited first. Each pays only its own kinds.
  const limited = blocks.filter((b) => b.covers !== "any").sort((a, b) => (a.covers as CostKind[]).length - (b.covers as CostKind[]).length);
  for (const block of limited) {
    const kinds = block.covers as CostKind[];
    const amount = block.amount.kind === "fixed" ? block.amount.cents : block.amount.kind === "full_tuition" ? tuitionCost : cost;
    const left = pay(kinds, amount);
    // b. What a limited award cannot use is shown, never moved to other costs.
    if (left > 0 && block.amount.kind === "fixed") unusable.set(block.id, left);
  }

  // c. Money with no limit pays what is left.
  const allKinds = [...remaining.keys()];
  for (const block of blocks.filter((b) => b.covers === "any")) {
    const amount = block.amount.kind === "fixed" ? block.amount.cents : cost;
    pay(allKinds, amount);
  }

  // d. Gap = what is still not paid. Never below 0.
  const gap = [...remaining.values()].reduce((a, b) => a + b, 0);
  return { cost, paid, gap, unusable };
}

export function yearlyGap(input: { costs: CostLine[]; blocks: FundingBlock[]; year: number }): YearResult {
  const { year } = input;
  const lines = input.costs.filter((c) => !c.years || c.years.includes(year));
  const active = withoutConflicts(input.blocks.filter((b) => b.switchedOn && b.status !== "unavailable"));
  const blocks = active.filter((b) => paidInYear(b, year));
  const laterYear = (b: FundingBlock) => year > (b.firstYear ?? 1) && year <= (b.lastYear ?? Number.POSITIVE_INFINITY);

  const low = payOneSide(lines.map((l) => ({ kind: l.kind, amount: l.low })), blocks);
  const high = payOneSide(lines.map((l) => ({ kind: l.kind, amount: l.high })), blocks);

  const unusableIds = new Set([...low.unusable.keys(), ...high.unusable.keys()]);
  return {
    year,
    cost: { low: low.cost, high: high.cost },
    moneyIn: { low: low.paid, high: high.paid },
    gap: { low: low.gap, high: high.gap },
    unusable: [...unusableIds].map((blockId) => ({
      blockId,
      amount: { low: low.unusable.get(blockId) ?? 0, high: high.unusable.get(blockId) ?? 0 },
    })),
    conditional: blocks.filter((b) => b.renewal === "conditional" && laterYear(b)).map((b) => b.id),
    notConfirmed: active.filter((b) => b.renewal === "unknown" && laterYear(b)).map((b) => b.id),
  };
}

/** The three numbers of the Cost X-Ray card (spec F6), for year 1. */
export function costXray(input: { costs: CostLine[]; blocks: FundingBlock[]; degreeYears?: number }): {
  gapToday: Range;
  gapIfFunded: Range | { decidedByUniversity: true };
  confirmedGap: Range | null;
} {
  // The card does not depend on the FutureProof switches.
  const blocks = input.blocks.filter((b) => b.status !== "unavailable").map((b) => ({ ...b, switchedOn: true }));
  const gapFor = (chosen: FundingBlock[]) => yearlyGap({ costs: input.costs, blocks: chosen, year: 1 }).gap;

  const assumed = blocks.filter((b) => b.status === "assumed");
  const confirmed = blocks.filter((b) => b.status === "confirmed");

  // "Gap if funded" is FutureProof's Best case, chosen over the whole degree, shown for year 1 (spec 2.5).
  const bestCase = applyPreset({ blocks, costs: input.costs, years: input.degreeYears ?? DEFAULT_DEGREE_YEARS }, "best");

  return {
    gapToday: gapFor(assumed),
    // "Full need": the university calculates the family's share, so we never show $0 (spec F6).
    gapIfFunded: blocks.some((b) => b.amount.kind === "full_need") ? { decidedByUniversity: true } : gapFor(bestCase),
    confirmedGap: confirmed.length ? gapFor([...assumed, ...confirmed]) : null,
  };
}

/** Yearly cost increases chosen by the student (spec F31). A what-if setting, not a prediction. */
export interface IncreasePercent {
  tuition?: number;
  living?: number;
}

/** Cost lines for one year, with the chosen increase applied again each year (spec 4.6 step 5). */
function costsForYear(costs: CostLine[], year: number, increase: IncreasePercent = {}): CostLine[] {
  return costs.map((line) => {
    const percent = line.kind === "tuition" || line.kind === "fees" ? increase.tuition : LIVING_COSTS.includes(line.kind) ? increase.living : undefined;
    if (!percent) return line;
    const factor = (1 + percent / 100) ** (year - 1);
    return { ...line, low: Math.round(line.low * factor), high: Math.round(line.high * factor) };
  });
}

/** Year by year for the whole degree. The total is the sum of yearly gaps (spec 4.6 step 5). */
export function degreeView(input: { costs: CostLine[]; blocks: FundingBlock[]; years: number; increasePercent?: IncreasePercent }): {
  years: YearResult[];
  totalGap: Range;
} {
  const years = Array.from({ length: input.years }, (_, i) =>
    yearlyGap({ costs: costsForYear(input.costs, i + 1, input.increasePercent), blocks: input.blocks, year: i + 1 }),
  );
  return {
    years,
    totalGap: {
      low: years.reduce((sum, y) => sum + y.gap.low, 0),
      high: years.reduce((sum, y) => sum + y.gap.high, 0),
    },
  };
}

/** Preset buttons (spec 2.5): Best case / My plan / Stress. Returns new blocks, changes nothing else. */
export function applyPreset(
  input: { blocks: FundingBlock[]; costs: CostLine[]; years: number },
  preset: "best" | "my_plan" | "stress",
): FundingBlock[] {
  const { blocks } = input;
  if (preset === "my_plan") return blocks;
  if (preset === "stress") {
    return blocks.map((b) => (b.status === "potential" && b.certainty === "competitive" ? { ...b, switchedOn: false } : b));
  }

  // Best case: every award the student may get, as long as the awards can be combined.
  const all = blocks.map((b) => ({ ...b, switchedOn: b.status !== "unavailable" }));
  const inConflict = all.filter((b) => b.switchedOn && all.some((o) => o.switchedOn && o.id !== b.id && conflicts(b, o)));
  if (!inConflict.length) return all;

  // Try every allowed combination of the conflicting awards; keep the one with the smallest total gap.
  // If two are equal, the first by name wins (spec 4.6 step 6).
  let best: { blocks: FundingBlock[]; gap: Cents; names: string } | null = null;
  for (let mask = 0; mask < 1 << inConflict.length; mask++) {
    const chosen = inConflict.filter((_, i) => mask & (1 << i));
    if (chosen.some((a, i) => chosen.slice(i + 1).some((b) => conflicts(a, b)))) continue;
    // Only full combinations: if another award could be added without a conflict, this one is not "best".
    if (inConflict.some((x) => !chosen.includes(x) && !chosen.some((c) => conflicts(c, x)))) continue;
    const chosenIds = new Set(chosen.map((b) => b.id));
    const candidate = all.map((b) => (inConflict.includes(b) ? { ...b, switchedOn: chosenIds.has(b.id) } : b));
    const gap = degreeView({ costs: input.costs, blocks: candidate, years: input.years }).totalGap.high;
    const names = chosen.map((b) => b.name).sort().join("|");
    if (!best || gap < best.gap || (gap === best.gap && names < best.names)) best = { blocks: candidate, gap, names };
  }
  return best!.blocks;
}

/** One switch (spec 2.5). Switching on an award switches off the awards it cannot be combined with. */
export function toggleBlock(blocks: FundingBlock[], id: string, on: boolean): {
  blocks: FundingBlock[];
  message?: { kind: "cannot_combine"; switchedOff: string[] };
} {
  const target = blocks.find((b) => b.id === id);
  if (!target) return { blocks };
  const switchedOff = on ? blocks.filter((b) => b.id !== id && b.switchedOn && conflicts(b, target)).map((b) => b.id) : [];
  const next = blocks.map((b) => (b.id === id ? { ...b, switchedOn: on } : switchedOff.includes(b.id) ? { ...b, switchedOn: false } : b));
  return switchedOff.length ? { blocks: next, message: { kind: "cannot_combine", switchedOff } } : { blocks: next };
}

export type RiskFlag = { kind: "depends_on_one_award"; blockId: string; gapWithout: Range };

/** Share of the yearly cost that one award must cover to count as "the plan depends on it" (product setting). */
const DEPENDS_ON_ONE_AWARD_SHARE = 0.5;

/** Risk flags (spec 2.5, simple rules in code). Uses year 1 and the high side of ranges. */
export function riskFlags(input: { costs: CostLine[]; blocks: FundingBlock[] }): RiskFlag[] {
  const base = yearlyGap({ costs: input.costs, blocks: input.blocks, year: 1 });
  const flags: RiskFlag[] = [];
  for (const block of input.blocks) {
    if (!block.switchedOn || block.status === "assumed" || block.status === "unavailable") continue;
    const without = yearlyGap({ costs: input.costs, blocks: input.blocks.map((b) => (b.id === block.id ? { ...b, switchedOn: false } : b)), year: 1 });
    if (without.gap.high - base.gap.high >= base.cost.high * DEPENDS_ON_ONE_AWARD_SHARE) {
      flags.push({ kind: "depends_on_one_award", blockId: block.id, gapWithout: without.gap });
    }
  }
  return flags;
}

/** The standard order of arrival steps, used when dates are missing (spec 2.5 part 4). */
const ARRIVAL_ORDER = ["acceptance", "enrollment_deposit", "visa", "flight", "housing_deposit", "arrival", "first_weeks", "first_scholarship_payment", "first_semester"];

/** "Can I actually arrive?" Money left after each payment, in date order (spec 4.6 step 7). */
export function arrivalCashflow(input: {
  cashBeforeTravel: Cents;
  payments: { kind: string; amount: Cents; date?: string }[];
  income: { kind: string; amount: Cents; date?: string }[];
}): { moneyNeeded: Cents; runsOutAt: string | null; orderAssumed: boolean } {
  const steps = [
    ...input.payments.map((p) => ({ ...p, change: -p.amount })),
    ...input.income.map((p) => ({ ...p, change: p.amount })),
  ];
  const orderAssumed = steps.some((s) => !s.date);
  const rank = (kind: string) => (ARRIVAL_ORDER.includes(kind) ? ARRIVAL_ORDER.indexOf(kind) : ARRIVAL_ORDER.length);
  steps.sort((a, b) => (orderAssumed ? rank(a.kind) - rank(b.kind) : a.date!.localeCompare(b.date!) || a.change - b.change));

  let balance = input.cashBeforeTravel;
  let lowest = balance;
  let runsOutAt: string | null = null;
  for (const step of steps) {
    balance += step.change;
    if (balance < 0 && runsOutAt === null) runsOutAt = step.kind;
    lowest = Math.min(lowest, balance);
  }
  return { moneyNeeded: lowest < 0 ? -lowest : 0, runsOutAt, orderAssumed };
}
