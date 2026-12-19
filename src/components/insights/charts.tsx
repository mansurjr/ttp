"use client";
// Insights charts on shadcn/ui charts (Recharts). One blue series on a quiet grid: the bars carry the
// message, and every value is in the tooltip and in a screen-reader table next to the chart.
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/shadcn/chart";

const BLUE = "var(--blue)";

export interface BarItem {
  label: string;
  count: number;
}

/** Ranked groups as horizontal bars, largest first. */
export function RankedBars({ items, series }: { items: BarItem[]; series: string }) {
  const config = { count: { label: series, color: BLUE } } satisfies ChartConfig;
  // Long names need room; short lists keep a compact height.
  const height = Math.max(120, items.length * 36 + 16);
  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
      <BarChart data={items} layout="vertical" margin={{ left: 0, right: 28, top: 4, bottom: 4 }} barCategoryGap={8}>
        <XAxis type="number" dataKey="count" hide allowDecimals={false} />
        <YAxis type="category" dataKey="label" width={150} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} interval={0} />
        <ChartTooltip cursor={{ fill: "var(--page)" }} content={<ChartTooltipContent hideIndicator />} />
        <Bar
          dataKey="count"
          fill="var(--color-count)"
          radius={[0, 8, 8, 0]}
          maxBarSize={24}
          label={{ position: "right", fontSize: 12, fill: "var(--ink)", fontWeight: 600 }}
          animationDuration={700}
          animationEasing="ease-out"
        />
      </BarChart>
    </ChartContainer>
  );
}

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`));

/** Actions per day as a soft area, so a trend reads at a glance. */
export function DailyArea({ data, series }: { data: { date: string; events: number }[]; series: string }) {
  const config = { events: { label: series, color: BLUE } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full">
      <AreaChart data={data} margin={{ left: 4, right: 12, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="insights-daily" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-events)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--color-events)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="date" tickFormatter={dayLabel} tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tick={{ fontSize: 12 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 12 }} />
        <ChartTooltip cursor={{ stroke: "var(--line)" }} content={<ChartTooltipContent labelFormatter={(value) => dayLabel(String(value))} />} />
        <Area dataKey="events" type="monotone" stroke="var(--color-events)" strokeWidth={2} fill="url(#insights-daily)" animationDuration={800} animationEasing="ease-out" />
      </AreaChart>
    </ChartContainer>
  );
}
