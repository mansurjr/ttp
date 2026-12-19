// Insights (spec 1.7): what real students use and want, from anonymous events and profiles.
// Counts only. Small groups are hidden in src/logic/insights.ts before anything reaches this page.
import type { Metadata } from "next";
import { connection } from "next/server";
import { DailyArea, RankedBars, type BarItem } from "@/components/insights/charts";
import { InfoTip, PageHeader, Panel, Stat, TILE } from "@/components/ui/surface";
import { MAJOR_GROUPS } from "@/config/majors";
import { insightsText as it } from "@/content/insights";
import { startText } from "@/content/start";
import type { Group } from "@/logic/insights";
import { loadInsights, loadUniversityNames } from "@/services/insights";

export const metadata: Metadata = { title: it.metaTitle };

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => startText.countries[code] ?? startText.citizenships[code] ?? regionNames.of(code) ?? code;
const majorName = (value: string) => MAJOR_GROUPS.find((m) => m.value === value)?.label ?? value;

function ChartPanel({ id, title, group, series, label, note }: {
  id: string;
  title: string;
  group: Group;
  series: string;
  label: (key: string) => string;
  note?: string;
}) {
  const items: BarItem[] = group.items.map((g) => ({ label: label(g.key), count: g.count }));
  const notes = [note, group.hiddenGroups ? it.hidden(group.hiddenGroups) : null].filter(Boolean).join(" ");
  return (
    <Panel labelledBy={id} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h2 id={id} className="font-display text-lg font-semibold text-navy">{title}</h2>
        {notes ? <InfoTip text={notes} /> : null}
      </div>
      {items.length ? (
        <>
          <div aria-hidden="true">
            <RankedBars items={items} series={series} />
          </div>
          {/* The same numbers for screen readers, since the chart itself is a picture. */}
          <table className="sr-only">
            <caption>{title}</caption>
            <tbody>
              {items.map((item) => (
                <tr key={item.label}><th scope="row">{item.label}</th><td>{item.count}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className={`${TILE} text-sm text-muted`}>{it.empty}</p>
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
      <PageHeader title={it.title} tip={it.tip} />

      <Panel>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpiList.map((k) => (
            <Stat key={k.label} className={TILE} label={k.label} value={k.value.toLocaleString("en-US")} size="big" />
          ))}
        </dl>
      </Panel>

      <Panel labelledBy="daily-title" className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <h2 id="daily-title" className="font-display text-lg font-semibold text-navy">{it.daily.title}</h2>
          <InfoTip text={it.daily.tip} />
        </div>
        <div aria-hidden="true">
          <DailyArea data={daily} series={it.daily.series} />
        </div>
        <table className="sr-only">
          <caption>{it.daily.title}</caption>
          <tbody>
            {daily.map((d) => (
              <tr key={d.date}><th scope="row">{d.date}</th><td>{d.events}</td></tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartPanel id="countries" title={c.countries.title} series={c.countries.series} group={interests.countries} label={countryName} />
        <ChartPanel id="majors" title={c.majors.title} series={c.majors.series} group={interests.majors} label={majorName} />
        <ChartPanel id="citizenships" title={c.citizenships.title} series={c.citizenships.series} group={interests.citizenships} label={countryName} />
        <ChartPanel
          id="budgets"
          title={c.budgets.title}
          series={c.budgets.series}
          group={interests.budgets}
          label={(key) => key}
          note={interests.budgets.notGiven ? it.notGiven(interests.budgets.notGiven) : undefined}
        />
        <ChartPanel id="universities" title={c.universities.title} series={c.universities.series} group={interests.universities} label={(slug) => names[slug] ?? slug} />
        <ChartPanel id="filters" title={c.filters.title} series={c.filters.series} group={interests.filters} label={(key) => it.filters[key] ?? key} />
      </div>
    </div>
  );
}
