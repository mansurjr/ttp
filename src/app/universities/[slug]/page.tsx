// University page (spec F4), with the Cost X-Ray (F6), funding check (F7) and FutureProof (2.5)
// for a logged-in student. Public facts work without login.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { startDemo } from "@/app/actions";
import { CostXray } from "@/components/universities/cost-xray";
import { Deadlines, Overview, Parts, Programs, Requirements, Sources } from "@/components/universities/facts";
import { FutureProof } from "@/components/universities/futureproof";
import { Costs, Funding } from "@/components/universities/money";
import { Badge, Card, LEVEL_TONE } from "@/components/ui/ui";
import { t } from "@/content/en";
import { ut } from "@/content/universities";
import { date } from "@/lib/format";
import type { ProgramRow, UniversityRecord } from "@/logic/evaluate";
import { DEFAULT_DEGREE_YEARS, loadUniversityPage } from "@/services/universities";

// Slugs are lowercase words with dashes (supabase/migrations/0001). Anything else is not a university.
const Slug = z.string().regex(/^[a-z0-9-]{1,120}$/);

/** Degree length from the program data when published (spec 2.5 part 3), else the default. */
function degreeYears(record: UniversityRecord): number {
  // The programs table has duration_years; the shared row type leaves it out.
  const programs = record.programs as (ProgramRow & { duration_years?: number | string | null })[];
  const years = Math.round(Number(programs.find((p) => p.degree_level === "bachelor" && p.duration_years)?.duration_years ?? 0));
  return years >= 1 ? years : DEFAULT_DEGREE_YEARS;
}

function rateNotes(record: UniversityRecord, rates: Record<string, number>, dates: Record<string, string>): string[] {
  const currencies = [...new Set([...record.costs.map((c) => c.currency), ...record.scholarships.map((s) => s.currency)])];
  return currencies
    .filter((c): c is string => !!c && c !== "USD" && rates[c] != null && dates[c] != null)
    .map((c) => ut.xray.rate(c, rates[c].toLocaleString("en-US", { maximumFractionDigits: 4 }), date(dates[c])));
}

const NAV: { id: string; label: string }[] = [
  { id: "overview", label: ut.page.sections.overview },
  { id: "programs", label: ut.page.sections.programs },
  { id: "requirements", label: ut.page.sections.requirements },
  { id: "costs", label: ut.page.sections.costs },
  { id: "funding", label: ut.page.sections.funding },
  { id: "deadlines", label: ut.page.sections.deadlines },
  { id: "what-to-send", label: ut.page.sections.parts },
  { id: "sources", label: ut.page.sections.sources },
];

export default async function UniversityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = Slug.safeParse(slug);
  if (!parsed.success) notFound();
  const data = await loadUniversityPage(parsed.data);
  if (!data) notFound();

  const { record, card, student, isChecked, programTotal } = data;
  const u = record.university;
  const years = degreeYears(record);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/universities" className="text-sm text-blue hover:underline"><Icon icon={icons.back} size={14} className="mr-1" />{ut.page.back}</Link>

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {isChecked ? <Badge tone="ok"><Icon icon={icons.verified} size={13} className="mr-1" />{ut.explorer.checkedBadge}</Badge> : <Badge tone="info"><Icon icon={icons.lastCycle} size={13} className="mr-1" />{ut.explorer.lastCycleBadge}</Badge>}
          {!isChecked ? <span className="text-xs text-muted">{ut.explorer.bulkNote}</span> : null}
        </div>
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{u.name}</h1>
        <p className="text-sm text-muted">{[u.city, u.country].filter(Boolean).join(", ")}</p>
        <p className="max-w-3xl text-sm text-ink">{isChecked ? ut.page.checkedNote : ut.page.bulkNote}</p>
        <nav aria-label={ut.page.sections.overview} className="flex flex-wrap gap-2 text-xs">
          {card ? <a href="#futureproof" className="rounded-full bg-blue px-3 py-1 font-medium text-white hover:bg-blue/90">{ut.page.analyze}</a> : null}
          {NAV.map((item) => (
            <a key={item.id} href={`#${item.id}`} className="rounded-full border border-line bg-card px-3 py-1 text-ink hover:text-blue">{item.label}</a>
          ))}
        </nav>
      </header>

      {student && card ? (
        <>
          <Card>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex flex-col gap-2">
                <h2 className="text-lg font-semibold text-navy">{ut.match.title}</h2>
                <p className="text-3xl font-semibold text-navy">
                  {card.match.shown} <span className="text-sm font-normal text-muted">{ut.match.outOf}</span>
                </p>
                <p className="max-w-md text-xs text-muted">{t.fitNotChance}</p>
                <div className="flex flex-wrap gap-2">
                  <Badge tone={LEVEL_TONE[card.level.level]}>{t.levels[card.level.level]}</Badge>
                  <Badge tone="info">{t.lists[card.list]}</Badge>
                  <Badge tone={card.confidence === "high" ? "ok" : card.confidence === "medium" ? "warn" : "off"}>{t.confidence[card.confidence]}</Badge>
                  {card.money.provisional ? <Badge tone="warn">{t.xray.provisional}</Badge> : null}
                  {student.isDemo ? <Badge tone="off">{ut.fp.example}: {t.demoName}</Badge> : null}
                </div>
                {card.blockers.map((b) => <p key={b.code} className="text-sm text-bad">{t.blockers[b.code] ?? b.code}</p>)}
                {card.warnings.map((w) => <p key={w.code} className="text-sm text-warn">{t.warnings[w.code] ?? w.code}</p>)}
              </div>
              <div className="flex-1 lg:max-w-2xl">
                <h2 className="mb-3 text-lg font-semibold text-navy">{t.xray.title}</h2>
                <CostXray xray={card.xray} costLines={card.costLines} fundingBlocks={card.fundingBlocks} years={years} rateNotes={rateNotes(record, data.rates, data.rateDates)} />
              </div>
            </div>
          </Card>

          <Card className="scroll-mt-6">
            <div id="futureproof" className="mb-4 flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold text-navy">{ut.fp.title}</h2>
                {student.isDemo ? <Badge tone="off">{ut.fp.example}</Badge> : null}
              </div>
              <p className="max-w-3xl text-sm text-muted">{ut.fp.subtitle}</p>
            </div>
            {card.costLines.length ? (
              <FutureProof costLines={card.costLines} fundingBlocks={card.fundingBlocks} years={years} costsComplete={card.xray.costsComplete} />
            ) : (
              <p className="text-sm text-muted">{card.xray.tuitionWaived ? t.xray.tuitionWaived : ut.xray.noCosts}</p>
            )}
          </Card>
        </>
      ) : student ? (
        <Card><p className="text-sm text-ink">{ut.page.futureproofOnlyChecked}</p></Card>
      ) : isChecked ? (
        <Card className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink">{ut.page.signInForCheck}</p>
          <form action={startDemo}>
            <button type="submit" className="rounded-lg bg-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-blue/90">{ut.explorer.cta}</button>
          </form>
        </Card>
      ) : null}

      <Overview record={record} />
      <Programs record={record} total={programTotal} />
      <Requirements record={record} />
      <Costs record={record} />
      <Funding record={record} card={card} />
      <Deadlines record={record} />
      <Parts record={record} />
      <Sources record={record} />
    </div>
  );
}
