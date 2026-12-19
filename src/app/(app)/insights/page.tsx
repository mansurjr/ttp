// Insights (spec 1.7): what real students use and want, from anonymous events and profiles.
// Counts only. Small groups are hidden in src/logic/insights.ts before anything reaches this page.
import type { Metadata } from "next";
import { connection } from "next/server";
import { DailyArea, RankedBars, type BarItem } from "@/components/insights/charts";
import { EmptyArt, PageHeader, Panel, Stat, TILE } from "@/components/ui/surface";
import { MAJOR_GROUPS } from "@/config/majors";
import { insightsText as it } from "@/content/insights";
import { startText } from "@/content/start";
import type { Group } from "@/logic/insights";
import { loadInsights, loadUniversityNames } from "@/services/insights";

export const metadata: Metadata = { title: it.metaTitle };

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => startText.countries[code] ?? startText.citizenships[code] ?? regionNames.of(code) ?? code;
const majorName = (value: string) => MAJOR_GROUPS.find((m) => m.value === value)?.label ?? value;

/**
 * The numbers of a chart for screen readers, since the chart itself is a picture. The sr-only box is a div around
 * the table: a table ignores overflow, so on its own it would stick out and scroll the page sideways on a phone.
 */
function ScreenReaderTable({ caption, rows }: { caption: string; rows: { key: string; label: string; value: number }[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}><th scope="row">{row.label}</th><td>{row.value}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartPanel({ id, title, group, series, label }: {
  id: string;
  title: string;
  group: Group;
  series: string;
  label: (key: string) => string;
}) {
  const items: BarItem[] = group.items.map((g) => ({ label: label(g.key), count: g.count }));
  return (
    <Panel labelledBy={id} className="flex flex-col gap-4">
      <h2 id={id} className="font-display text-lg font-semibold text-navy">{title}</h2>
      {items.length ? (
        <>
          <div aria-hidden="true">
            <RankedBars items={items} series={series} />
          </div>
          <ScreenReaderTable caption={title} rows={items.map((item) => ({ key: item.label, label: item.label, value: item.count }))} />
        </>
      ) : (
        <EmptyArt bare art="chart" title={it.empty} className={TILE} />
      )}
    </Panel>
  );
}

export default async function InsightsPage() {
  await connection(); // live numbers on every visit, never a copy from build time
  const insights = await loadInsights();
  const { kpis, daily, interests } = insights;
  const names = await loadUniversityNames(interests.universities.items.map((g) => g.key));

  const kpiList = [
    { label: it.kpis.visitors, value: kpis.visitors },
    { label: it.kpis.demosStarted, value: kpis.demosStarted },
    { label: it.kpis.plansSubmitted, value: kpis.plansSubmitted },
    { label: it.kpis.advisorQuestions, value: kpis.advisorQuestions },
  ];
  const c = it.charts;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={it.title} art="chart" />

      <Panel>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpiList.map((k) => (
            <Stat key={k.label} className={TILE} label={k.label} value={k.value.toLocaleString("en-US")} size="big" />
          ))}
        </dl>
      </Panel>

      <Panel labelledBy="daily-title" className="flex flex-col gap-4">
        <h2 id="daily-title" className="font-display text-lg font-semibold text-navy">{it.daily.title}</h2>
        <div aria-hidden="true">
          <DailyArea data={daily} series={it.daily.series} />
        </div>
        <ScreenReaderTable caption={it.daily.title} rows={daily.map((d) => ({ key: d.date, label: d.date, value: d.events }))} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartPanel id="countries" title={c.countries.title} series={c.countries.series} group={interests.countries} label={countryName} />
        <ChartPanel id="majors" title={c.majors.title} series={c.majors.series} group={interests.majors} label={majorName} />
        <ChartPanel id="citizenships" title={c.citizenships.title} series={c.citizenships.series} group={interests.citizenships} label={countryName} />
        <ChartPanel id="budgets" title={c.budgets.title} series={c.budgets.series} group={interests.budgets} label={(key) => key} />
        <ChartPanel id="universities" title={c.universities.title} series={c.universities.series} group={interests.universities} label={(slug) => names[slug] ?? slug} />
        <ChartPanel id="filters" title={c.filters.title} series={c.filters.series} group={interests.filters} label={(key) => it.filters[key] ?? key} />
      </div>
    </div>
  );
}
