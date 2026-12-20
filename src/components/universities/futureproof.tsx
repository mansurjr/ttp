"use client";
// FutureProof Stress Test and Year by year (spec 2.5, F30). Runs src/logic/funding.ts in the browser,
// so every number changes at once with no page reload.
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCurrency } from "@/components/ui/display-currency";
import { Stat, TILE } from "@/components/ui/surface";
import { Toggle } from "@/components/ui/toggle";
import { Badge, Note } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { currencyAmount, money, moneyRange, partialRange, type DisplayCurrency } from "@/lib/format";
import { applyPreset, riskFlags, toggleBlock, type CostLine, type FundingBlock } from "@/logic/funding";
import { summarizePlan, type PlanSummary } from "./plan";

type Preset = "best" | "my_plan" | "stress";
type Tone = "ok" | "warn" | "info" | "off";

// "at least" before totals when some costs are not published (spec F6).
const AT_LEAST = `${t.xray.atLeast} `;

// spec 2.5: Confirmed green, Potential amber, Assumed blue, Unavailable grey. Always with the text.
const STATUS_TONE: Record<FundingBlock["status"], Tone> = { confirmed: "ok", potential: "warn", assumed: "info", unavailable: "off" };

interface Props {
  costLines: CostLine[];
  fundingBlocks: FundingBlock[];
  years: number;
  costsComplete: boolean;
  familyBudget: number | null;
}

function amountText(block: FundingBlock, currency: DisplayCurrency, familyBudget: number | null): string {
  // Avoid rounding a family's own entry twice by converting it back from USD cents.
  if (block.id === "family") return familyBudget == null ? t.xray.notConfirmed : currencyAmount(familyBudget, currency.code);
  if (block.amount.kind === "full_need") return ut.fp.fullNeed;
  if (block.amount.kind === "full_tuition") return ut.fp.fullTuition;
  return money(block.amount.cents, currency);
}

function Switch({ on, disabled, label, onChange }: { on: boolean; disabled?: boolean; label: string; onChange: (on: boolean) => void }) {
  return <Toggle on={on} disabled={disabled} label={label} text={on ? ut.fp.on : ut.fp.off} onChange={onChange} />;
}

const gapTone = (decided: boolean, high: number) => (decided ? "text-warn" : high > 0 ? "text-bad" : "text-ok");

type Shown = { text: string; sentence: boolean; decided?: boolean };

/**
 * Total gap over the years with a number. When the university decides some years (full need), the total is
 * "at least", and a $0 there is not a fact: the university decides (spec F6, never $0 for full need).
 */
function totalGapText(summary: PlanSummary, complete: boolean, currency: DisplayCurrency, short = false): Shown {
  if (summary.decidedYears && summary.knownGap.high === 0) return { text: ut.fp.decided, sentence: true, decided: true };
  if (summary.decidedYears) return { text: `${AT_LEAST}${moneyRange(summary.knownGap, currency)}`, sentence: false };
  return partialRange(summary.knownGap, complete, short, currency);
}

function worstYearText(summary: PlanSummary, complete: boolean, currency: DisplayCurrency): Shown {
  if (summary.worstYear) return partialRange(summary.worstYear.gap, complete, false, currency);
  // No known year has a gap: either the university decides those years, or the gap really is $0.
  if (summary.decidedYears) return { text: ut.fp.decided, sentence: true, decided: true };
  return partialRange({ low: 0, high: 0 }, complete, false, currency);
}

export function FutureProof({ costLines, fundingBlocks, years, costsComplete, familyBudget }: Props) {
  const currency = useCurrency();
  // "My plan" = exactly the switches the student chose (spec 2.5). The shown blocks may come from a preset.
  const [plan, setPlan] = useState<FundingBlock[]>(fundingBlocks);
  const [blocks, setBlocks] = useState<FundingBlock[]>(fundingBlocks);
  const [preset, setPreset] = useState<Preset>("my_plan");
  const [message, setMessage] = useState<string | null>(null);

  const summary = useMemo(() => summarizePlan(costLines, blocks, years), [costLines, blocks, years]);
  const flags = useMemo(() => riskFlags({ costs: costLines, blocks }), [costLines, blocks]);
  const nameOf = (id: string) => fundingBlocks.find((b) => b.id === id)?.name ?? id;
  const atLeast = costsComplete ? "" : AT_LEAST;
  const totalGap = totalGapText(summary, costsComplete, currency);
  const totalGapTone = gapTone(!!totalGap.decided, summary.knownGap.high);
  const worst = worstYearText(summary, costsComplete, currency);

  function choose(next: FundingBlock[]) {
    setBlocks(next);
    setPlan(next);
    setPreset("my_plan");
  }

  function onToggle(id: string, on: boolean) {
    const result = toggleBlock(blocks, id, on);
    choose(result.blocks);
    setMessage(result.message ? ut.fp.cannotCombine(result.message.switchedOff.map(nameOf).join(", ")) : null);
  }

  function onEndsAfterYear1(id: string, ends: boolean) {
    const original = fundingBlocks.find((b) => b.id === id);
    const update = (list: FundingBlock[]) =>
      list.map((b) => (b.id === id ? { ...b, lastYear: ends ? b.firstYear ?? 1 : original?.lastYear } : b));
    setBlocks(update(blocks));
    setPlan(update(plan));
  }

  function onPreset(next: Preset | "reset") {
    setMessage(null);
    if (next === "reset") {
      setPlan(fundingBlocks);
      setBlocks(fundingBlocks);
      setPreset("my_plan");
      return;
    }
    setPreset(next);
    setBlocks(next === "my_plan" ? plan : applyPreset({ blocks: plan, costs: costLines, years }, next));
  }

  const first = summary.years[0];
  const fp = ut.fp;
  // Renewal notes for the later years, said once above the table instead of under every year.
  const conditional = unique(summary.years.flatMap((y) => y.conditional)).map(nameOf);
  const notConfirmed = unique(summary.years.flatMap((y) => y.notConfirmed)).map(nameOf);
  const unusable = first?.unusable.filter((u) => u.amount.high > 0) ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        {(["best", "my_plan", "stress"] as const).map((key) => (
          <Button
            key={key}
            variant="unstyled"
            aria-pressed={preset === key}
            onClick={() => onPreset(key)}
            title={fp.presetHelp[key]}
            className={`cursor-pointer rounded-full border px-5 py-2 text-sm font-medium ${preset === key ? "border-blue bg-blue text-white" : "border-line bg-card text-navy hover:border-blue hover:text-blue"}`}
          >
            {fp.presets[key]}
          </Button>
        ))}
        <Button variant="mutedLink" onClick={() => onPreset("reset")} title={fp.presetHelp.reset} className="min-h-0 rounded-full px-3 py-2 hover:text-blue hover:no-underline">
          {fp.presets.reset}
        </Button>
      </div>

      {/* Funding blocks with switches */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-navy">{fp.blocks}</h3>
        <ul className="flex flex-col gap-2">
          {blocks.map((block) => {
            const isAward = block.status === "potential" || block.status === "confirmed";
            const unavailable = block.status === "unavailable";
            return (
              <li key={block.id} className="flex flex-col gap-3 rounded-xl bg-page px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-navy">{block.id === "family" ? fp.familyName : block.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <Badge tone={STATUS_TONE[block.status]}>{fp.status[block.status]}</Badge>
                    <span className="font-medium text-ink">{amountText(block, currency, familyBudget)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  {isAward ? (
                    <Toggle
                      on={block.lastYear === (block.firstYear ?? 1)}
                      disabled={!block.switchedOn}
                      label={`${block.name}: ${fp.endsAfterYear1}`}
                      text={fp.endsAfterYear1}
                      onChange={(on) => onEndsAfterYear1(block.id, on)}
                    />
                  ) : null}
                  <Switch on={block.switchedOn && !unavailable} disabled={unavailable} label={block.name} onChange={(on) => onToggle(block.id, on)} />
                </div>
              </li>
            );
          })}
        </ul>
        {message ? <p className="mt-2 text-sm text-warn" role="status">{message}</p> : null}
      </div>

      {/* Risk flags (spec 2.5): code writes the sentence and the number. */}
      <div aria-live="polite" className={flags.length || unusable.length ? "flex flex-col gap-2" : "sr-only"}>
        {flags.map((flag) => (
          <Note key={flag.blockId}>{fp.dependsOn(nameOf(flag.blockId), moneyRange(flag.gapWithout, currency))}</Note>
        ))}
        {unusable.map((u) => (
          <p key={u.blockId} className="rounded-xl bg-page px-4 py-3 text-sm text-ink">
            {fp.unusable(nameOf(u.blockId), moneyRange(u.amount, currency))}
          </p>
        ))}
      </div>

      {/* Year by year (spec 2.5 part 3): a table on a laptop, cards on a phone. */}
      <div>
        <YearNotes conditional={conditional} notConfirmed={notConfirmed} />
        <table className="hidden w-full text-left text-sm md:table">
          <thead className="text-xs text-muted">
            <tr className="border-b border-line">
              <th scope="col" className="py-2.5 pr-3 font-medium">{fp.table.year}</th>
              <th scope="col" className="py-2.5 pr-3 text-right font-medium">{fp.table.cost}</th>
              <th scope="col" className="py-2.5 pr-3 text-right font-medium">{fp.table.moneyIn}</th>
              <th scope="col" className="py-2.5 text-right font-medium">{fp.table.gap}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {summary.years.map((y) => (
              <tr key={y.year} className="align-top">
                <td className="py-3 pr-3 font-medium text-navy">{y.year}</td>
                <td className="py-3 pr-3 text-right text-ink">{atLeast}{moneyRange(y.cost, currency)}</td>
                <td className="py-3 pr-3 text-right text-ink">{y.decided ? fp.decided : moneyRange(y.moneyIn, currency)}</td>
                <td className={`py-3 text-right font-semibold ${gapTone(y.decided, y.gap.high)}`}>
                  {y.decided ? fp.decided : partialRange(y.gap, costsComplete, true, currency).text}
                </td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="py-3 pr-3 text-navy">{fp.table.total}</td>
              <td className="py-3 pr-3 text-right text-ink">{atLeast}{moneyRange(summary.totalCost, currency)}</td>
              <td className="py-3 pr-3 text-right text-ink">
                {summary.decidedYears && summary.knownMoneyIn.high === 0 ? fp.decided : `${summary.decidedYears ? AT_LEAST : ""}${moneyRange(summary.knownMoneyIn, currency)}`}
              </td>
              <td className={`py-3 text-right ${totalGapTone}`}>{totalGapText(summary, costsComplete, currency, true).text}</td>
            </tr>
          </tbody>
        </table>

        <ul className="flex flex-col gap-2 md:hidden">
          {summary.years.map((y) => (
            <li key={y.year} className="rounded-xl bg-page p-4 text-sm">
              <p className="font-semibold text-navy">{fp.table.year} {y.year}</p>
              <p className="text-ink">{fp.table.cost}: {atLeast}{moneyRange(y.cost, currency)}</p>
              <p className="text-ink">{fp.table.moneyIn}: {y.decided ? fp.decided : moneyRange(y.moneyIn, currency)}</p>
              <p className={`font-semibold ${gapTone(y.decided, y.gap.high)}`}>
                {fp.table.gap}: {y.decided ? fp.decided : partialRange(y.gap, costsComplete, true, currency).text}
              </p>
            </li>
          ))}
        </ul>
      </div>

      {/* Under the table (spec 2.5 part 3): big numbers, small labels. */}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat className={TILE} label={fp.totalCost} value={`${atLeast}${moneyRange(summary.totalCost, currency)}`} />
        <Stat className={TILE} label={fp.totalGap} value={totalGap.text} size={totalGap.sentence ? "text" : "normal"} tone={totalGapTone} />
        <Stat
          className={TILE}
          label={summary.worstYear ? `${fp.worstYear}: ${fp.table.year} ${summary.worstYear.year}` : fp.worstYear}
          value={worst.text}
          size={worst.sentence ? "text" : "normal"}
          tone={worst.decided ? "text-warn" : undefined}
        />
        <Stat className={TILE} label={fp.yearsWithGap} value={fp.yearsOf(summary.yearsWithGap, years)} />
      </dl>
    </div>
  );
}

const unique = (ids: string[]) => [...new Set(ids)];

/** One line per award whose renewal after year 1 is conditional or not confirmed (spec 1.6 rule 2). */
function YearNotes({ conditional, notConfirmed }: { conditional: string[]; notConfirmed: string[] }) {
  if (!conditional.length && !notConfirmed.length) return null;
  return (
    <p className="mb-3 flex flex-col gap-0.5 text-sm text-muted">
      {conditional.map((name) => <span key={`c-${name}`}>{ut.fp.conditional}: {name}</span>)}
      {notConfirmed.map((name) => <span key={`n-${name}`}>{ut.fp.renewalNotConfirmed}: {name}</span>)}
    </p>
  );
}
