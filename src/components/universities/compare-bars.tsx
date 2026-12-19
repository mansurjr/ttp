"use client";
// One value next to the median and average, as short horizontal bars (shadcn chart on Recharts).
// The university is blue and the benchmarks are grey, so the eye goes to the university first.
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

export function CompareBars({ items, kind }: { items: CompareItem[]; kind: keyof typeof FORMAT }) {
  const config = { value: { label: "Value", color: "var(--blue)" } } satisfies ChartConfig;
  const format = FORMAT[kind];
  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height: items.length * 40 + 8 }}>
      <BarChart data={items} layout="vertical" margin={{ left: 0, right: 64, top: 4, bottom: 4 }} barCategoryGap={10}>
        <XAxis type="number" dataKey="value" hide domain={[0, "dataMax"]} />
        <YAxis type="category" dataKey="label" width={112} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} interval={0} />
        <Bar dataKey="value" radius={[0, 8, 8, 0]} maxBarSize={22} animationDuration={700} animationEasing="ease-out" isAnimationActive>
          {items.map((item) => (
            <Cell key={item.label} fill={item.emphasis ? "var(--blue)" : "var(--line)"} />
          ))}
          <LabelList dataKey="value" position="right" formatter={(value) => format(Number(value))} fontSize={12} fill="var(--ink)" fontWeight={600} />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
