// University page (spec F4), with the Cost X-Ray (F6), funding check (F7) and FutureProof (2.5)
// for a logged-in student. Public facts work without login.
import type { Metadata } from "next";
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { Art } from "@/components/ui/art";
import { CurrencyProvider } from "@/components/ui/display-currency";
import { ApplicationCheckLink } from "@/components/studio/application-check-link";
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
import { currencyFor, date } from "@/lib/format";
import { loadCompare } from "@/services/benchmarks";
import { trackPageView } from "@/services/tracking";
import type { ProgramRow } from "@/logic/evaluate";
import { DEFAULT_DEGREE_YEARS, loadUniversityPage } from "@/services/universities";

// Slugs are lowercase words with dashes (supabase/migrations/0001). Anything else is not a university.
const Slug = z.string().regex(/^[a-z0-9-]{1,120}$/);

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

// The tab title and the page need the same data, so it loads once per request.
const loadPage = cache(async (slug: string) => {
  const parsed = Slug.safeParse(slug);
  return parsed.success ? loadUniversityPage(parsed.data) : null;
});

// Each page has its own tab title, and a missing university says so (WCAG 2.4.2).
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await loadPage((await params).slug);
  return { title: data ? ut.page.metaTitle(data.record.university.name) : ut.page.notFoundTitle };
}

export default async function UniversityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = Slug.safeParse(slug);
  if (!parsed.success) notFound();
  const data = await loadPage(parsed.data);
  if (!data) notFound();
  await trackPageView("university_viewed", { slug: parsed.data });
  // Record Cost X-Ray view for signed-in students so "Open your first Cost X-Ray" checks off on Home.
  if (data.card) await trackPageView("cost_xray_opened", { slug: parsed.data });

  const { record, card, student, isChecked, programTotal, rates, rateDates } = data;
  const compare = await loadCompare(record, rates);
  const u = record.university;
  const currency = currencyFor(student?.input.budget.currency, rates, rateDates);
  const display = { currency, rates };
  // Preserve both rates for a cross-currency conversion through USD (spec 4.5).
  const usedCurrencies = [
    ...new Set([
      ...record.costs.map((c) => c.currency),
      ...record.scholarships.map((s) => s.currency).filter((c): c is string => Boolean(c)),
      ...(student?.input.budget.currency ? [student.input.budget.currency] : []),
    ]),
  ].filter((c) => c !== "USD" && Number.isFinite(rates[c]) && rates[c] > 0);
  const rateSummary = usedCurrencies.length
    ? usedCurrencies
        .map((c) => `1 USD = ${rates[c]} ${c}${rateDates[c] ? ` (${date(rateDates[c])})` : ""}`)
        .join("; ")
    : null;
  // Use published bachelor duration when available, otherwise default to 4 years.
  const programs = record.programs as (ProgramRow & { duration_years?: number | string | null })[];
  const rawYears = Math.round(Number(programs.find((p) => p.degree_level === "bachelor" && p.duration_years)?.duration_years ?? 0));
  const years = rawYears >= 1 ? rawYears : DEFAULT_DEGREE_YEARS;

  const content = (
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
            {/* Ink, not muted: the band's blue tint takes grey text under 4.5:1 on a phone. */}
            <p className="mt-2 flex items-center gap-1.5 text-ink">
              <Icon icon={icons.location} size={15} className="shrink-0 text-muted" />
              {[u.city, u.country].filter(Boolean).join(", ")}
            </p>
          </div>
          <Art name="campus" size="custom" sizes="(min-width: 1024px) 144px, 112px" eager className="-my-4 hidden size-28 sm:block lg:size-36" />
        </div>
        <nav aria-label={ut.page.sectionsLabel} className="scroll-row -mx-4 flex gap-2 px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {card ? <a href="#futureproof" className={`${BUTTON.primarySmall} shrink-0 whitespace-nowrap`}>{ut.page.analyze}</a> : null}
          {student && isChecked ? <ApplicationCheckLink slug={u.slug} name={u.name} className="shrink-0 whitespace-nowrap lg:min-h-9" /> : null}
          {/* 44 px tall to tap on a phone or tablet; 36 px on a laptop, like the button next to them. */}
          {NAV.map((item) => (
            <a key={item.id} href={`#${item.id}`} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-card px-4 py-2 text-sm text-ink ring-1 ring-inset ring-line hover:text-blue hover:ring-blue lg:min-h-9">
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
              <CostXray xray={card.xray} costLines={card.costLines} fundingBlocks={card.fundingBlocks} years={years} rateSummary={rateSummary} />
            </div>
          </Panel>

          <Panel id="futureproof" labelledBy="futureproof-title" className="scroll-mt-6">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 id="futureproof-title" className="font-display text-2xl font-semibold text-navy">{ut.fp.title}</h2>
              <Art name="coins" size="sm" eager className="-my-3 hidden sm:block" />
            </div>
            {card.costLines.length ? (
              <FutureProof
                costLines={card.costLines}
                fundingBlocks={card.fundingBlocks}
                years={years}
                costsComplete={card.xray.costsComplete}
                familyBudget={student.budgetKnown && student.input.budget.currency === currency.code ? student.input.budget.amount : null}
              />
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
          <Link href="/start" className={BUTTON.primary}>{ut.explorer.cta}</Link>
        </Panel>
      ) : null}

      <Compare benchmarks={compare.benchmarks} figures={compare.figures} studentSat={student?.input.tests.sat ?? null} />
      <Overview record={record} />
      <Programs record={record} total={programTotal} />
      <Requirements record={record} />
      <Costs record={record} display={display} rateSummary={rateSummary} />
      <Funding record={record} display={display} card={card} />
      <Deadlines record={record} />
      <Parts record={record} />
    </div>
  );
  return <CurrencyProvider currency={currency}>{content}</CurrencyProvider>;
}
