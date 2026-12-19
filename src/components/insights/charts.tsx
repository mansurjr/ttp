"use client";
// Insights charts on shadcn/ui charts (Recharts). One blue series on a quiet grid: the bars carry the
// message, and every value is in the tooltip and in a screen-reader table next to the chart.
// The charts are drawn at once: no growing bars and no sliding tooltip (user rule: no moving animations).
// The page wraps each chart in aria-hidden and gives screen readers a table, so the Recharts keyboard layer is off:
// it would add a tab stop that nobody can hear.
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis, type YAxisTickContentProps } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/shadcn/chart";
import { shortLabel } from "./label";

const BLUE = "var(--blue)";
/** Room for the university or country names on the left of the ranked bars. */
const LABEL_WIDTH = 150;
/** Recharts focuses an inner layer (tabindex -1) on a tap; without this a dark box is drawn around the bars. */
const NO_TAP_RING = "[&_g:focus]:outline-hidden";

export interface BarItem {
  label: string;
  count: number;
}

/**
 * One-line axis label. Recharts wraps a long name onto the next bar, so the label is drawn as a single line and cut
 * short instead (src/components/insights/label.ts). The tooltip keeps the full name.
 */
function AxisLabel({ x, y, payload, fill }: YAxisTickContentProps) {
  return (
    <text x={x} y={y} dy={4} textAnchor="end" fontSize={12} fill={fill} className="recharts-cartesian-axis-tick-value">
      {shortLabel(String(payload.value))}
    </text>
  );
}

/** Ranked groups as horizontal bars, largest first. */
export function RankedBars({ items, series }: { items: BarItem[]; series: string }) {
  const config = { count: { label: series, color: BLUE } } satisfies ChartConfig;
  // Long names need room; short lists keep a compact height.
  const height = Math.max(120, items.length * 36 + 16);
  return (
    <ChartContainer config={config} className={`aspect-auto w-full ${NO_TAP_RING}`} style={{ height }}>
      <BarChart data={items} layout="vertical" margin={{ left: 0, right: 28, top: 4, bottom: 4 }} barCategoryGap={8} accessibilityLayer={false}>
        <XAxis type="number" dataKey="count" hide allowDecimals={false} />
        <YAxis type="category" dataKey="label" width={LABEL_WIDTH} tickLine={false} axisLine={false} tick={AxisLabel} interval={0} />
        {/* Recharts starts a wide tooltip at the left edge of the bars, so it may only be as wide as the bar area:
            then a long name wraps instead of pushing the page sideways on a phone. No cursor block behind the bar,
            it covered the value label. */}
        <ChartTooltip
          isAnimationActive={false}
          cursor={false}
          wrapperStyle={{ maxWidth: `calc(100% - ${LABEL_WIDTH}px)` }}
          content={<ChartTooltipContent hideIndicator />}
        />
        <Bar
          dataKey="count"
          fill="var(--color-count)"
          radius={[0, 8, 8, 0]}
          maxBarSize={24}
          label={{ position: "right", fontSize: 12, fill: "var(--ink)", fontWeight: 600 }}
          isAnimationActive={false}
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
    <ChartContainer config={config} className={`aspect-auto h-56 w-full ${NO_TAP_RING}`}>
      <AreaChart data={data} margin={{ left: 4, right: 12, top: 8, bottom: 0 }} accessibilityLayer={false}>
        <defs>
          <linearGradient id="insights-daily" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-events)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--color-events)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="date" tickFormatter={dayLabel} tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} tick={{ fontSize: 12 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 12 }} />
        <ChartTooltip isAnimationActive={false} cursor={{ stroke: "var(--line)" }} content={<ChartTooltipContent labelFormatter={(value) => dayLabel(String(value))} />} />
        <Area dataKey="events" type="monotone" stroke="var(--color-events)" strokeWidth={2} fill="url(#insights-daily)" isAnimationActive={false} />
      </AreaChart>
    </ChartContainer>
  );
}
