"use client";
// FutureProof Stress Test and Year by year (spec 2.5, F30). Runs src/logic/funding.ts in the browser,
// so every number changes at once with no page reload.
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { money, moneyRange } from "@/lib/format";
import { applyPreset, riskFlags, toggleBlock, type CostLine, type FundingBlock } from "@/logic/funding";
import { summarizePlan } from "./plan";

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
}

function amountText(block: FundingBlock): string {
  if (block.amount.kind === "full_need") return ut.fp.fullNeed;
  if (block.amount.kind === "full_tuition") return ut.fp.fullTuition;
  return money(block.amount.cents);
}

function Switch({ on, disabled, label, onChange }: { on: boolean; disabled?: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`inline-flex items-center gap-2 rounded-full border px-1 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${on ? "border-blue bg-blue/10 text-blue" : "border-line bg-page text-muted"}`}
    >
      <span className={`h-4 w-4 rounded-full transition ${on ? "bg-blue" : "bg-line"}`} aria-hidden="true" />
      <span className="pr-2">{on ? ut.fp.on : ut.fp.off}</span>
    </button>
  );
}

export function FutureProof({ costLines, fundingBlocks, years, costsComplete }: Props) {
  // "My plan" = exactly the switches the student chose (spec 2.5). The shown blocks may come from a preset.
  const [plan, setPlan] = useState<FundingBlock[]>(fundingBlocks);
  const [blocks, setBlocks] = useState<FundingBlock[]>(fundingBlocks);
  const [preset, setPreset] = useState<Preset>("my_plan");
  const [message, setMessage] = useState<string | null>(null);

  const summary = useMemo(() => summarizePlan(costLines, blocks, years), [costLines, blocks, years]);
  const flags = useMemo(() => riskFlags({ costs: costLines, blocks }), [costLines, blocks]);
  const nameOf = (id: string) => fundingBlocks.find((b) => b.id === id)?.name ?? id;
  const atLeast = costsComplete ? "" : AT_LEAST;
  const totalPrefix = summary.decidedYears || !costsComplete ? AT_LEAST : "";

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

  return (
    <div className="flex flex-col gap-5">
      {/* Presets */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {(["best", "my_plan", "stress"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={preset === key}
              onClick={() => onPreset(key)}
              title={fp.presetHelp[key]}
              className={`rounded-lg border px-4 py-2 text-sm font-medium ${preset === key ? "border-blue bg-blue text-white" : "border-line bg-card text-ink hover:text-blue"}`}
            >
              {fp.presets[key]}
            </button>
          ))}
          <button type="button" onClick={() => onPreset("reset")} className="rounded-lg border border-line bg-card px-4 py-2 text-sm text-muted hover:text-blue">
            {fp.presets.reset}
          </button>
        </div>
        <p className="text-xs text-muted">
          {fp.setting}: <strong className="text-ink">{fp.presets[preset]}</strong> ({fp.presetHelp[preset]}) · {fp.whatIf}
        </p>
      </div>

      {/* Funding blocks with switches */}
      <div>
        <h3 className="mb-2 text-sm font-semibold text-navy">{fp.blocks}</h3>
        <ul className="flex flex-col gap-2">
          {blocks.map((block) => {
            const isAward = block.status === "potential" || block.status === "confirmed";
            const unavailable = block.status === "unavailable";
            return (
              <li key={block.id} className="flex flex-col gap-3 rounded-lg border border-line p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{block.id === "family" ? fp.familyName : block.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge tone={STATUS_TONE[block.status]}>{fp.status[block.status]}</Badge>
                    <span>{amountText(block)}</span>
                    {isAward ? <span>· {ut.page.renewal[block.renewal]}</span> : null}
                    {isAward ? <span>· {ut.page.certainty[block.certainty]}</span> : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {isAward ? (
                    <label className="flex items-center gap-2 text-xs text-ink">
                      <input
                        type="checkbox"
                        checked={block.lastYear === (block.firstYear ?? 1)}
                        disabled={!block.switchedOn}
                        onChange={(e) => onEndsAfterYear1(block.id, e.target.checked)}
                        className="h-4 w-4 accent-blue"
                      />
                      {fp.endsAfterYear1}
                    </label>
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
      <div aria-live="polite" className="flex flex-col gap-2">
        {flags.map((flag) => (
          <p key={flag.blockId} className="rounded-lg border border-warn/30 bg-warn-soft px-3 py-2 text-sm text-warn">
            ⚠️ {fp.dependsOn(nameOf(flag.blockId), moneyRange(flag.gapWithout))}
          </p>
        ))}
        {first?.unusable.filter((u) => u.amount.high > 0).map((u) => (
          <p key={u.blockId} className="rounded-lg border border-line bg-page px-3 py-2 text-sm text-muted">
            {fp.unusable(nameOf(u.blockId), moneyRange(u.amount))}
          </p>
        ))}
      </div>

      {/* Year by year (spec 2.5 part 3): a table on a laptop, cards on a phone. */}
      <div>
        <table className="hidden w-full text-left text-sm md:table">
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">{fp.table.year}</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">{fp.table.cost}</th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">{fp.table.moneyIn}</th>
              <th scope="col" className="py-2 text-right font-medium">{fp.table.gap}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {summary.years.map((y) => (
              <tr key={y.year} className="align-top">
                <td className="py-2 pr-3 text-ink">
                  {y.year}
                  <YearNotes conditional={y.conditional.map(nameOf)} notConfirmed={y.notConfirmed.map(nameOf)} />
                </td>
                <td className="py-2 pr-3 text-right text-ink">{atLeast}{moneyRange(y.cost)}</td>
                <td className="py-2 pr-3 text-right text-ink">{y.decided ? fp.decided : moneyRange(y.moneyIn)}</td>
                <td className={`py-2 text-right font-medium ${y.decided ? "text-warn" : y.gap.high > 0 ? "text-bad" : "text-ok"}`}>
                  {y.decided ? fp.decided : `${atLeast}${moneyRange(y.gap)}`}
                </td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="py-2 pr-3 text-navy">{fp.table.total}</td>
              <td className="py-2 pr-3 text-right text-ink">{atLeast}{moneyRange(summary.totalCost)}</td>
              <td className="py-2 pr-3 text-right text-ink">{summary.decidedYears ? AT_LEAST : ""}{moneyRange(summary.knownMoneyIn)}</td>
              <td className={`py-2 text-right ${summary.knownGap.high > 0 ? "text-bad" : "text-ok"}`}>
                {totalPrefix}{moneyRange(summary.knownGap)}
              </td>
            </tr>
          </tbody>
        </table>

        <ul className="flex flex-col gap-2 md:hidden">
          {summary.years.map((y) => (
            <li key={y.year} className="rounded-lg border border-line p-3 text-sm">
              <p className="font-medium text-navy">{fp.table.year} {y.year}</p>
              <p className="text-ink">{fp.table.cost}: {atLeast}{moneyRange(y.cost)}</p>
              <p className="text-ink">{fp.table.moneyIn}: {y.decided ? fp.decided : moneyRange(y.moneyIn)}</p>
              <p className={`font-medium ${y.decided ? "text-warn" : y.gap.high > 0 ? "text-bad" : "text-ok"}`}>
                {fp.table.gap}: {y.decided ? fp.decided : `${atLeast}${moneyRange(y.gap)}`}
              </p>
              <YearNotes conditional={y.conditional.map(nameOf)} notConfirmed={y.notConfirmed.map(nameOf)} />
            </li>
          ))}
        </ul>
      </div>

      {/* Under the table (spec 2.5 part 3) */}
      <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Stat term={fp.totalCost} value={`${atLeast}${moneyRange(summary.totalCost)}`} />
        <Stat term={fp.totalGap} value={`${totalPrefix}${moneyRange(summary.knownGap)}`} />
        <Stat term={fp.worstYear} value={summary.worstYear ? `${fp.table.year} ${summary.worstYear.year}: ${moneyRange(summary.worstYear.gap)}` : moneyRange({ low: 0, high: 0 })} />
        <Stat term={fp.yearsWithGap} value={fp.yearsOf(summary.yearsWithGap, years)} />
      </dl>
      {!costsComplete ? <p className="text-xs text-muted">{fp.atLeastNote}</p> : null}
      <p className="text-xs text-muted">{fp.whatIf} {ut.xray.pricesRise}</p>
    </div>
  );
}

function YearNotes({ conditional, notConfirmed }: { conditional: string[]; notConfirmed: string[] }) {
  if (!conditional.length && !notConfirmed.length) return null;
  return (
    <span className="mt-1 flex flex-col gap-0.5 text-xs font-normal text-muted">
      {conditional.map((name) => <span key={`c-${name}`}>{ut.fp.conditional}: {name}</span>)}
      {notConfirmed.map((name) => <span key={`n-${name}`}>{ut.fp.renewalNotConfirmed}: {name}</span>)}
    </span>
  );
}

function Stat({ term, value }: { term: string; value: string }) {
  return (
    <div className="rounded-lg bg-page p-3">
      <dt className="text-xs text-muted">{term}</dt>
      <dd className="mt-0.5 font-semibold text-ink">{value}</dd>
    </div>
  );
}
