// Public "Live numbers" (user decision, 20 Dec 2026: show the jury real users). Totals only, from
// src/services/live-stats.ts; no email, name or single person reaches this page.
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { SignUpsChart } from "@/components/admin/charts";
import { ChartBlock, RankedBlock } from "@/components/admin/sections";
import { PageHeader, Panel, Stat, TILE } from "@/components/ui/surface";
import { INSIGHTS_MIN_GROUP } from "@/config/insights";
import { liveText as l } from "@/content/live";
import { utcDate, utcTime } from "@/logic/admin";
import { countryName } from "@/logic/countries";
import { loadLiveStats } from "@/services/live-stats";

export const metadata: Metadata = { title: l.metaTitle, robots: { index: false, follow: false } };

export default async function LivePage() {
  await connection(); // read at request time (cached for a minute in the service), never at build time
  const { stats, loadedAt } = await loadLiveStats();
  const tiles = [
    { label: l.tiles.accounts, value: stats.accounts },
    { label: l.tiles.google, value: stats.google },
    { label: l.tiles.plans, value: stats.plans },
    { label: l.tiles.advisor, value: stats.advisorQuestions },
    { label: l.tiles.countries, value: stats.countries },
    { label: l.tiles.guests, value: stats.guests },
  ];
  const day = (date: string) => utcDate(date) ?? date;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-12 sm:py-16">
      <PageHeader title={l.title} art="chart">
        <div className="flex flex-col gap-1">
          <p className="text-base text-ink">{l.lead}</p>
          {stats.since ? <p className="text-sm text-muted">{l.since(day(stats.since))}</p> : null}
          <p className="text-sm text-muted">{l.updated(utcTime(loadedAt) ?? loadedAt)}</p>
        </div>
      </PageHeader>

      <Panel labelledBy="live-tiles">
        <h2 id="live-tiles" className="sr-only">{l.tiles.label}</h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {tiles.map((tile) => (
            <Stat key={tile.label} className={TILE} label={tile.label} value={tile.value.toLocaleString("en-US")} size="big" />
          ))}
        </dl>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="flex flex-col gap-4">
          <ChartBlock
            id="live-daily"
            title={l.daily.title}
            empty={l.daily.empty}
            hasData={stats.daily.some((d) => d.registered + d.guests > 0)}
            table={stats.daily.map((d) => ({ key: d.date, label: day(d.date), value: l.daily.row(d.registered, d.guests) }))}
          >
            <SignUpsChart data={stats.daily} labels={{ registered: l.daily.registered, guests: l.daily.guests }} />
          </ChartBlock>
        </Panel>
        <Panel className="flex flex-col gap-4">
          <RankedBlock
            id="live-countries"
            title={l.countries.title}
            empty={l.countries.empty}
            series={l.countries.series}
            items={stats.topCountries.map((c) => ({ label: countryName(c.key), count: c.count }))}
          />
          <p className="text-sm text-muted">{l.countries.note(INSIGHTS_MIN_GROUP)}</p>
        </Panel>
      </div>

      <Link href="/start" className="mx-auto inline-flex min-h-11 items-center rounded-full bg-blue px-6 text-base font-semibold text-white">
        {l.cta}
      </Link>
    </div>
  );
}
