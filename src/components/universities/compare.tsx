// "How it compares": SAT range, tuition and acceptance rate next to the median and average of every
// university in our list. Missing values say "Not published", never 0 (spec 1.6 rule 2).
import type { ReactNode } from "react";
import { InfoTip, Panel, TILE } from "@/components/ui/surface";
import { compareText as c } from "@/content/compare";
import type { BenchmarkRow, Benchmarks, Summary } from "@/logic/benchmarks";
import { CompareBars, type CompareItem } from "./compare-bars";

const SAT_MIN = 800;
const SAT_MAX = 1600;
const SAT_TICKS = [800, 1000, 1200, 1400, 1600];
const pos = (score: number) => ((Math.min(SAT_MAX, Math.max(SAT_MIN, score)) - SAT_MIN) / (SAT_MAX - SAT_MIN)) * 100;

function Block({ title, tip, children }: { title: string; tip: string; children: ReactNode }) {
  return (
    <div className={`${TILE} flex flex-col gap-3 bg-page`}>
      <div className="flex items-center gap-1.5">
        <h3 className="text-sm font-semibold text-navy">{title}</h3>
        <InfoTip text={tip} />
      </div>
      {children}
    </div>
  );
}

function SatStrip({ low, high, median, you }: { low: number | null; high: number | null; median: number | null; you: number | null }) {
  const hasRange = low != null && high != null;
  return (
    <div className="flex flex-col gap-3">
      <div aria-hidden="true" className="relative mt-2 h-3 rounded-full bg-card ring-1 ring-inset ring-line">
        {hasRange ? (
          <div className="absolute inset-y-0 rounded-full bg-blue" style={{ left: `${pos(low)}%`, width: `${Math.max(1.5, pos(high) - pos(low))}%` }} />
        ) : null}
        {median != null ? <div className="absolute -top-1.5 -bottom-1.5 w-0.5 -translate-x-1/2 rounded-full bg-muted" style={{ left: `${pos(median)}%` }} /> : null}
        {you != null ? (
          <div className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-navy shadow-md" style={{ left: `${pos(you)}%` }} />
        ) : null}
      </div>
      <div aria-hidden="true" className="flex justify-between text-[11px] text-muted tabular-nums">
        {SAT_TICKS.map((tick) => <span key={tick}>{tick}</span>)}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-4 rounded-full bg-blue" />
          <span className="text-muted">{c.thisOne}</span>
          <span className="font-semibold text-ink tabular-nums">{hasRange ? `${low}–${high}` : c.notPublished}</span>
        </li>
        {median != null ? (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-0.5 rounded-full bg-muted" />
            <span className="text-muted">{c.median}</span>
            <span className="font-semibold text-ink tabular-nums">{median}</span>
          </li>
        ) : null}
        {you != null ? (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-navy" />
            <span className="text-muted">{c.you}</span>
            <span className="font-semibold text-ink tabular-nums">{you}</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function bars(value: number | null, summary: Summary | null): CompareItem[] {
  return [
    ...(value != null ? [{ label: c.thisOne, value, emphasis: true }] : []),
    ...(summary ? [{ label: c.median, value: summary.median, emphasis: false }, { label: c.average, value: summary.average, emphasis: false }] : []),
  ];
}

function Comparison({ value, summary, kind }: { value: number | null; summary: Summary | null; kind: "usd" | "percent" }) {
  return (
    <>
      {value == null ? <p className="text-xs text-muted">{c.thisOne}: {c.notPublished}</p> : null}
      <CompareBars items={bars(value, summary)} kind={kind} />
    </>
  );
}

export function Compare({ benchmarks, figures, studentSat }: { benchmarks: Benchmarks; figures: BenchmarkRow; studentSat: number | null }) {
  const count = Math.max(benchmarks.tuitionCents?.count ?? 0, benchmarks.admitRate?.count ?? 0, benchmarks.satMid?.count ?? 0);
  if (!count) return null;
  return (
    <Panel id="compare" labelledBy="compare-title" className="scroll-mt-6">
      <div className="mb-5 flex items-center gap-2">
        <h2 id="compare-title" className="font-display text-xl font-semibold text-navy">{c.title}</h2>
        <InfoTip text={c.tip(count)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Block title={c.sat.title} tip={c.sat.tip}>
          <SatStrip low={figures.satLow} high={figures.satHigh} median={benchmarks.satMid?.median ?? null} you={studentSat} />
        </Block>
        <Block title={c.tuition.title} tip={c.tuition.tip}>
          <Comparison value={figures.tuitionCents} summary={benchmarks.tuitionCents} kind="usd" />
        </Block>
        <Block title={c.admit.title} tip={c.admit.tip}>
          <Comparison value={figures.admitRate} summary={benchmarks.admitRate} kind="percent" />
        </Block>
      </div>
    </Panel>
  );
}
