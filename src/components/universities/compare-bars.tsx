"use client";
// One value next to the median and average, as short horizontal bars (shadcn chart on Recharts).
// The university is blue and the benchmarks are grey, so the eye goes to the university first.
// The bars are drawn at once: no grow-in (user rule: no moving animations). The values are printed next to the
// bars and there is no tooltip, so the Recharts keyboard layer is off: it only added an empty tab stop.
// A screen reader skips the drawing and reads the same values as a list, each label with its own value.
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/shadcn/chart";
import { money } from "@/lib/format";

export interface CompareItem {
  label: string;
  value: number;
  emphasis: boolean;
}

const FORMAT = {
  usd: (cents: number) => money(cents),
  percent: (share: number) => `${(share * 100).toFixed(1)}%`,
} as const;

// 14 px text (no reading text below 14 px). --muted is 4.5:1 on the tile in both themes, and a benchmark bar in
// --field-line is 3:1, so it stays visible next to the blue one.
const TEXT_PX = 14;

export function CompareBars({ items, kind }: { items: CompareItem[]; kind: keyof typeof FORMAT }) {
  const config = { value: { label: "Value", color: "var(--blue)" } } satisfies ChartConfig;
  const format = FORMAT[kind];
  return (
    <>
      {/* Recharts focuses an inner layer (tabindex -1) on a click: the focus class keeps a dark box from showing. */}
      <ChartContainer aria-hidden="true" config={config} className="aspect-auto w-full [&_g:focus]:outline-hidden" style={{ height: items.length * 40 + 8 }}>
        <BarChart data={items} layout="vertical" margin={{ left: 0, right: 72, top: 4, bottom: 4 }} barCategoryGap={10} accessibilityLayer={false}>
          <XAxis type="number" dataKey="value" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="label" width={112} tickLine={false} axisLine={false} tick={{ fontSize: TEXT_PX, fill: "var(--muted)" }} interval={0} />
          <Bar dataKey="value" radius={[0, 8, 8, 0]} maxBarSize={22} isAnimationActive={false}>
            {items.map((item) => (
              <Cell key={item.label} fill={item.emphasis ? "var(--blue)" : "var(--field-line)"} />
            ))}
            <LabelList dataKey="value" position="right" formatter={(value) => format(Number(value))} fontSize={TEXT_PX} fill="var(--ink)" fontWeight={600} />
          </Bar>
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {items.map((item) => <li key={item.label}>{`${item.label}: ${format(item.value)}`}</li>)}
      </ul>
    </>
  );
}
