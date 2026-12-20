"use client";
// Admin panel charts on shadcn/ui charts (Recharts), in the style of src/components/insights/charts.tsx but with
// 14 px text, so they read on a projector (user rule: no text under 14 px).
// Drawn at once: no growing bars and no sliding tooltip (user rule: no moving animations). The page wraps each chart
// in aria-hidden and gives screen readers a table, so the Recharts keyboard layer is off.
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis, type YAxisTickContentProps } from "recharts";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/shadcn/chart";
import { middleLabel } from "@/components/insights/label";
import { utcTime } from "@/logic/admin";

const BLUE = "var(--blue)";
/** Second series (guests). Checked with the dataviz palette check against the light and the night card colors. */
const ORANGE = "#e4622f";
/** Room for the names on the left of the ranked bars, and the longest name that fits it at 14 px. */
const LABEL_WIDTH = 170;
const LABEL_CHARS = 20;
const TEXT = 14;
/** Recharts focuses an inner layer (tabindex -1) on a tap; without this a dark box is drawn around the bars. */
const NO_TAP_RING = "[&_g:focus]:outline-hidden";

export interface BarItem {
  label: string;
  count: number;
}

/**
 * One-line axis label, cut in the middle when too long, so names that start the same stay apart ("Abilene Christian
 * University" and its online program). The tooltip and the table keep the full name.
 */
function AxisLabel({ x, y, payload, fill }: YAxisTickContentProps) {
  return (
    <text x={x} y={y} dy={5} textAnchor="end" fontSize={TEXT} fill={fill} className="recharts-cartesian-axis-tick-value">
      {middleLabel(String(payload.value), LABEL_CHARS)}
    </text>
  );
}

/** Ranked groups as horizontal bars, largest first. */
export function RankedBars({ items, series }: { items: BarItem[]; series: string }) {
  const config = { count: { label: series, color: BLUE } } satisfies ChartConfig;
  const height = Math.max(120, items.length * 34 + 16);
  return (
    <ChartContainer config={config} className={`aspect-auto w-full text-sm ${NO_TAP_RING}`} style={{ height }}>
      <BarChart data={items} layout="vertical" margin={{ left: 0, right: 36, top: 4, bottom: 4 }} barCategoryGap={8} accessibilityLayer={false}>
        <XAxis type="number" dataKey="count" hide allowDecimals={false} />
        <YAxis type="category" dataKey="label" width={LABEL_WIDTH} tickLine={false} axisLine={false} tick={AxisLabel} interval={0} />
        <ChartTooltip
          isAnimationActive={false}
          cursor={false}
          wrapperStyle={{ maxWidth: `calc(100% - ${LABEL_WIDTH}px)` }}
          content={<ChartTooltipContent hideIndicator className="text-sm" />}
        />
        <Bar
          dataKey="count"
          fill="var(--color-count)"
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
          label={{ position: "right", fontSize: TEXT, fill: "var(--ink)", fontWeight: 600 }}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLabel = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`));
const DAY_AXIS = { dataKey: "date", tickFormatter: dayLabel, tickLine: false, axisLine: false, tickMargin: 8, minTickGap: 28, tick: { fontSize: TEXT } } as const;
/** Hour bars: the axis shows "05:00", the tooltip the full "20 Dec 2026, 05:00" (UTC). */
const HOUR_AXIS = { ...DAY_AXIS, tickFormatter: (key: string) => `${key.slice(11, 13)}:00`, minTickGap: 40 } as const;
const hourLabel = (key: string) => utcTime(`${key}:00:00Z`) ?? key;
const COUNT_AXIS = { allowDecimals: false, tickLine: false, axisLine: false, width: 36, tick: { fontSize: TEXT } } as const;

/** New accounts per day: registered and guests stacked, with a thin card-colored gap between the two. */
export function SignUpsChart({ data, labels, hourly = false }: {
  data: { date: string; registered: number; guests: number }[];
  labels: { registered: string; guests: string };
  /** `date` holds a UTC hour ("2026-12-20T05") instead of a day. */
  hourly?: boolean;
}) {
  const config = { registered: { label: labels.registered, color: BLUE }, guests: { label: labels.guests, color: ORANGE } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={`aspect-auto h-64 w-full text-sm ${NO_TAP_RING}`}>
      <BarChart data={data} margin={{ left: 4, right: 12, top: 8, bottom: 0 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis {...(hourly ? HOUR_AXIS : DAY_AXIS)} />
        <YAxis {...COUNT_AXIS} />
        <ChartTooltip isAnimationActive={false} cursor={false} content={<ChartTooltipContent className="text-sm" labelFormatter={(value) => (hourly ? hourLabel : dayLabel)(String(value))} />} />
        <ChartLegend itemSorter={null} content={<ChartLegendContent className="text-sm" />} />
        <Bar dataKey="registered" stackId="new" fill="var(--color-registered)" stroke="var(--card)" strokeWidth={2} isAnimationActive={false} />
        <Bar dataKey="guests" stackId="new" fill="var(--color-guests)" stroke="var(--card)" strokeWidth={2} radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  );
}

/** Unique visitors per day as a soft area, so a trend reads at a glance. */
export function VisitorsChart({ data, series }: { data: { date: string; visitors: number }[]; series: string }) {
  const config = { visitors: { label: series, color: BLUE } } satisfies ChartConfig;
  return (
    <ChartContainer config={config} className={`aspect-auto h-64 w-full text-sm ${NO_TAP_RING}`}>
      <AreaChart data={data} margin={{ left: 4, right: 12, top: 8, bottom: 0 }} accessibilityLayer={false}>
        <defs>
          <linearGradient id="admin-visitors" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-visitors)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--color-visitors)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis {...DAY_AXIS} />
        <YAxis {...COUNT_AXIS} />
        <ChartTooltip isAnimationActive={false} cursor={{ stroke: "var(--line)" }} content={<ChartTooltipContent className="text-sm" labelFormatter={(value) => dayLabel(String(value))} />} />
        <Area dataKey="visitors" type="monotone" stroke="var(--color-visitors)" strokeWidth={2} fill="url(#admin-visitors)" isAnimationActive={false} />
      </AreaChart>
    </ChartContainer>
  );
}
