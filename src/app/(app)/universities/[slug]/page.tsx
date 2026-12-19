// University page (spec F4), with the Cost X-Ray (F6), funding check (F7) and FutureProof (2.5)
// for a logged-in student. Public facts work without login.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { startDemo } from "@/app/actions";
import { Art } from "@/components/ui/art";
import { Compare } from "@/components/universities/compare";
import { CostXray } from "@/components/universities/cost-xray";
import { UniversityLogo } from "@/components/universities/logo";
import { Deadlines, Overview, Parts, Programs, Requirements } from "@/components/universities/facts";
import { FutureProof } from "@/components/universities/futureproof";
import { Costs, Funding } from "@/components/universities/money";
import { BUTTON, HEADER_BAND, InfoTip, Panel } from "@/components/ui/surface";
import { StatusBadge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { compareText } from "@/content/compare";
import { ut } from "@/content/universities";
import { loadCompare } from "@/services/benchmarks";
import { trackPageView } from "@/services/tracking";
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

const NAV: { id: string; label: string }[] = [
  { id: "compare", label: compareText.title },
  { id: "overview", label: ut.page.sections.overview },
  { id: "programs", label: ut.page.sections.programs },
  { id: "requirements", label: ut.page.sections.requirements },
  { id: "costs", label: ut.page.sections.costs },
  { id: "funding", label: ut.page.sections.funding },
  { id: "deadlines", label: ut.page.sections.deadlines },
  { id: "what-to-send", label: ut.page.sections.parts },
];

export default async function UniversityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = Slug.safeParse(slug);
  if (!parsed.success) notFound();
  const data = await loadUniversityPage(parsed.data);
  if (!data) notFound();
  await trackPageView("university_viewed", { slug: parsed.data });

  const { record, card, student, isChecked, programTotal } = data;
  const compare = await loadCompare(record);
  const u = record.university;
  const years = degreeYears(record);

  return (
    <div className="flex flex-col gap-8">
      <Link href="/universities" className={`${BUTTON.link} self-start`}>
        <Icon icon={icons.back} size={14} />
        {ut.page.back}
      </Link>

      <header className="flex flex-col gap-4">
        <div className={`${HEADER_BAND} flex items-center gap-4`}>
          <UniversityLogo logo={u.logo_url?.startsWith("https://") ? u.logo_url : null} website={u.website} name={u.name} size={64} />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">{u.name}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-muted">
              <Icon icon={icons.location} size={15} />
              {[u.city, u.country].filter(Boolean).join(", ")}
            </p>
          </div>
          <Art name="campus" size="custom" sizes="(min-width: 1024px) 144px, 112px" eager className="-my-4 hidden size-28 sm:block lg:size-36" />
        </div>
        <nav aria-label={ut.page.sectionsLabel} className="scroll-row -mx-4 flex gap-2 px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {card ? <a href="#futureproof" className={`${BUTTON.primarySmall} shrink-0 whitespace-nowrap`}>{ut.page.analyze}</a> : null}
          {NAV.map((item) => (
            <a key={item.id} href={`#${item.id}`} className="shrink-0 whitespace-nowrap rounded-full bg-card px-4 py-2 text-sm text-ink ring-1 ring-inset ring-line hover:text-blue hover:ring-blue">
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      {student && card ? (
        <>
          <Panel>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
              <div className="flex flex-col gap-4">
                <div>
                  {/* Low data confidence shows the same number in a lighter tone, so low and high never look the same. */}
                  <p className={`font-display text-5xl font-semibold leading-none ${card.confidence === "low" ? "text-navy/60" : "text-navy"}`}>
                    {card.match.shown}
                    <span className="ml-2 font-sans text-sm font-normal text-muted">{ut.match.outOf}</span>
                  </p>
                  <div className="mt-2 flex items-center gap-1">
                    <h2 className="text-sm font-medium text-muted">{ut.match.title}</h2>
                    <InfoTip text={`${t.fitNotChance} ${t.confidence[card.confidence]}.`} />
                  </div>
                </div>
                <StatusBadge level={card.level.level} list={card.list} />
                {card.blockers.length || card.warnings.length ? (
                  <ul className="space-y-1 text-sm">
                    {card.blockers.map((b) => <li key={b.code} className="font-medium text-bad">{t.blockers[b.code] ?? b.code}</li>)}
                    {card.warnings.map((w) => <li key={w.code} className="text-warn">{t.warnings[w.code] ?? w.code}</li>)}
                  </ul>
                ) : null}
              </div>
              <CostXray xray={card.xray} costLines={card.costLines} fundingBlocks={card.fundingBlocks} years={years} />
            </div>
          </Panel>

          <Panel id="futureproof" labelledBy="futureproof-title" className="scroll-mt-6">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 id="futureproof-title" className="font-display text-2xl font-semibold text-navy">{ut.fp.title}</h2>
              <Art name="coins" size="sm" eager className="-my-3 hidden sm:block" />
            </div>
            {card.costLines.length ? (
              <FutureProof costLines={card.costLines} fundingBlocks={card.fundingBlocks} years={years} costsComplete={card.xray.costsComplete} />
            ) : (
              <p className="text-sm text-ink">{card.xray.tuitionWaived ? t.xray.tuitionWaived : ut.xray.noCosts}</p>
            )}
          </Panel>
        </>
      ) : student ? (
        <Panel><p className="text-sm text-ink">{ut.page.futureproofOnlyChecked}</p></Panel>
      ) : isChecked ? (
        <Panel className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink">{ut.page.signInForCheck}</p>
          <form action={startDemo}>
            <button type="submit" className={BUTTON.primary}>{ut.explorer.cta}</button>
          </form>
        </Panel>
      ) : null}

      <Compare benchmarks={compare.benchmarks} figures={compare.figures} studentSat={student?.input.tests.sat ?? null} />
      <Overview record={record} />
      <Programs record={record} total={programTotal} />
      <Requirements record={record} />
      <Costs record={record} />
      <Funding record={record} card={card} />
      <Deadlines record={record} />
      <Parts record={record} />
    </div>
  );
}
