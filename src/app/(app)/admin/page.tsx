// Admin panel: every user, their countries, growth and usage (user decision, 20 Dec 2026: an admin panel for the
// owner to show the jury; not in spec v4.0). Admins only: everyone else gets a plain 404 (src/lib/admin-access.ts).
import type { Metadata } from "next";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { SignUpsChart, VisitorsChart } from "@/components/admin/charts";
import { ChartBlock, CountryTable, RankedBlock, Tile } from "@/components/admin/sections";
import { UsersTable, type UserView } from "@/components/admin/users-table";
import { EmptyArt, PageHeader, Panel, SectionTitle, TILE } from "@/components/ui/surface";
import { ADMIN } from "@/config/admin";
import { MAJOR_GROUPS } from "@/config/majors";
import { adminText as a } from "@/content/admin";
import { requireAdmin } from "@/lib/admin-access";
import { utcDate, utcTime, type AdminReport, type Count } from "@/logic/admin";
import { countryName } from "@/logic/countries";
import { loadAdminData } from "@/services/admin";
import { loadUniversityNames } from "@/services/insights";

export const metadata: Metadata = { title: a.metaTitle, robots: { index: false, follow: false } };
// Live numbers on every visit, never a cached copy.
export const dynamic = "force-dynamic";

/** One read per request, shared by the header line and the panels. */
const getAdminData = cache(loadAdminData);

const majorName = (value: string) => MAJOR_GROUPS.find((m) => m.value === value)?.label ?? value;
const eventName = (key: string) => a.events[key] ?? key;
const bars = (counts: Count[], label: (key: string) => string) => counts.map((c) => ({ label: label(c.key), count: c.count }));

// The admin check runs before anything streams, so everyone else gets a real 404.
export default async function AdminPage() {
  const { preview } = await requireAdmin();
  await connection();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={a.title} art="chart">
        <div className="flex flex-col gap-1">
          <p className="text-base text-ink">{a.intro}</p>
          <Suspense fallback={<p className="text-sm text-muted">{a.loading}</p>}>
            <LoadedAt />
          </Suspense>
          {preview ? <p className="w-fit rounded-lg bg-warn-soft px-3 py-1.5 text-sm font-medium text-warn">{a.preview}</p> : null}
        </div>
      </PageHeader>
      <Suspense fallback={<AdminLoading />}>
        <AdminPanels />
      </Suspense>
    </div>
  );
}

async function LoadedAt() {
  const { loadedAt } = await getAdminData();
  return <p className="text-sm text-muted">{a.loadedAt(utcTime(loadedAt) ?? loadedAt)}</p>;
}

function AdminLoading() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">{a.loading}</p>
      <AdminSkeleton />
    </div>
  );
}

async function AdminPanels() {
  const { report } = await getAdminData();
  const names = await loadUniversityNames(report.usage.universities.map((g) => g.key));
  return (
    <>
      <Tiles report={report} />
      <Countries report={report} />
      <Growth report={report} />
      <Usage report={report} universityName={(slug) => names[slug] ?? slug} />
      <Users report={report} />
    </>
  );
}

function Tiles({ report }: { report: AdminReport }) {
  const t = report.tiles;
  const tiles = [
    { label: a.tiles.allUsers, value: t.allUsers },
    { label: a.tiles.registered, value: t.registered },
    { label: a.tiles.google, value: t.google },
    { label: a.tiles.guests, value: t.guests },
    { label: a.tiles.newToday, value: t.newToday },
    { label: a.tiles.newRecent, value: t.newRecent },
    { label: a.tiles.activeRecent, value: t.activeRecent },
    { label: a.tiles.plansBuilt, value: t.plansBuilt, note: t.demoCopies ? a.tiles.demoCopies(t.demoCopies) : null },
    { label: a.tiles.advisorQuestions, value: t.advisorQuestions },
    { label: a.tiles.countries, value: t.countries },
  ];
  return (
    <Panel labelledBy="admin-tiles">
      <h2 id="admin-tiles" className="sr-only">{a.tiles.label}</h2>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tiles.map((tile) => <Tile key={tile.label} {...tile} />)}
      </dl>
    </Panel>
  );
}

function Countries({ report }: { report: AdminReport }) {
  const c = report.countries;
  const t = a.countries;
  const hasResidence = c.residence.length > 0;
  return (
    <Panel labelledBy="admin-countries" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <SectionTitle id="admin-countries" title={t.title} />
        <p className="text-sm text-muted">{t.basis(c.plans, c.noCountry)}</p>
      </div>
      {c.table.length ? (
        <div className={`grid gap-6 ${hasResidence ? "xl:grid-cols-3" : "lg:grid-cols-2"}`}>
          <RankedBlock id="admin-citizenship" title={t.citizenship} empty={t.empty} series={t.series} items={bars(c.citizenship, countryName)} />
          {hasResidence ? <RankedBlock id="admin-residence" title={t.residence} empty={t.empty} series={t.series} items={bars(c.residence, countryName)} /> : null}
          <CountryTable
            id="admin-country-table"
            caption={t.table.caption}
            columns={{ country: t.table.country, citizens: t.table.citizens, residents: t.table.residents }}
            rows={c.table.map((row) => ({ ...row, name: countryName(row.code) }))}
          />
        </div>
      ) : (
        <EmptyArt bare art="globe" title={t.empty} className={TILE} />
      )}
    </Panel>
  );
}

function Growth({ report }: { report: AdminReport }) {
  const g = a.growth;
  const daily = report.daily;
  const label = (date: string) => utcDate(date) ?? date;
  return (
    <Panel labelledBy="admin-growth" className="flex flex-col gap-5">
      <SectionTitle id="admin-growth" title={g.title} />
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartBlock
          id="admin-signups"
          title={g.signUps.title}
          empty={g.empty}
          hasData={daily.some((d) => d.registered + d.guests > 0)}
          table={daily.map((d) => ({ key: d.date, label: label(d.date), value: g.signUps.row(d.registered, d.guests) }))}
        >
          <SignUpsChart data={daily} labels={{ registered: g.signUps.registered, guests: g.signUps.guests }} />
        </ChartBlock>
        <ChartBlock
          id="admin-visitors"
          title={g.visitors.title}
          empty={g.empty}
          hasData={daily.some((d) => d.visitors > 0)}
          table={daily.map((d) => ({ key: d.date, label: label(d.date), value: d.visitors }))}
        >
          <VisitorsChart data={daily} series={g.visitors.series} />
        </ChartBlock>
      </div>
      <ChartBlock
        id="admin-hourly"
        title={g.hourly.title}
        empty={g.hourly.empty}
        hasData={report.hourly.some((h) => h.registered + h.guests > 0)}
        table={report.hourly.map((h) => ({ key: h.hour, label: utcTime(`${h.hour}:00:00Z`) ?? h.hour, value: g.signUps.row(h.registered, h.guests) }))}
      >
        <SignUpsChart hourly data={report.hourly.map((h) => ({ ...h, date: h.hour }))} labels={{ registered: g.signUps.registered, guests: g.signUps.guests }} />
      </ChartBlock>
    </Panel>
  );
}

function Usage({ report, universityName }: { report: AdminReport; universityName: (slug: string) => string }) {
  const u = a.usage;
  const usage = report.usage;
  return (
    <Panel labelledBy="admin-usage" className="flex flex-col gap-5">
      <SectionTitle id="admin-usage" title={u.title} />
      <div className="grid gap-6 lg:grid-cols-2">
        <RankedBlock id="admin-events" title={u.events.title} empty={u.empty} series={u.events.series} items={bars(usage.events, eventName)} />
        <RankedBlock id="admin-universities" title={u.universities.title} empty={u.empty} series={u.universities.series} items={bars(usage.universities, universityName)} />
        <RankedBlock id="admin-majors" title={u.majors.title} empty={u.empty} series={u.majors.series} items={bars(usage.majors, majorName)} />
        <RankedBlock id="admin-wanted" title={u.wanted.title} empty={u.empty} series={u.wanted.series} items={bars(usage.wantedCountries, countryName)} />
      </div>
    </Panel>
  );
}

function Users({ report }: { report: AdminReport }) {
  const loaded = report.users.slice(0, ADMIN.loadedRows);
  const rows: UserView[] = loaded.map((r) => ({
    id: r.id,
    kind: r.kind,
    email: r.email,
    joined: utcTime(r.joinedAt) ?? r.joinedAt,
    citizenship: r.citizenship ? countryName(r.citizenship) : null,
    livesIn: r.residenceCountry ? countryName(r.residenceCountry) : null,
    major: r.major ? majorName(r.major) : null,
    plan: r.plan,
    advisor: r.advisorQuestions,
    lastActive: utcTime(r.lastActiveAt),
  }));
  return (
    <Panel labelledBy="admin-users" className="flex flex-col gap-5">
      <SectionTitle id="admin-users" title={a.users.title} />
      {rows.length ? (
        <UsersTable rows={rows} limit={ADMIN.tableRows} loadedAll={loaded.length === report.users.length} />
      ) : (
        <EmptyArt bare art="idCard" title={a.users.empty} className={TILE} />
      )}
    </Panel>
  );
}
