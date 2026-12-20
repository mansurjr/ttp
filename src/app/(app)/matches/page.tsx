// Matches (spec F5, 3.1): three lists, Where You Stand bars and the list health check.
// Every number comes from src/logic through evaluateAll; this page only sorts cards into sections.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { majorName } from "@/ai/profile";
import { AlsoWorthCard } from "@/components/matches/also-worth";
import { groupByList, listHealth } from "@/components/matches/derive";
import { HealthCheck } from "@/components/matches/health-check";
import { MatchCard } from "@/components/matches/match-card";
import { NotFitList } from "@/components/matches/not-fit-list";
import { NotYetCard } from "@/components/matches/not-yet-card";
import { Disclosure } from "@/components/ui/disclosure";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { EmptyArt, PageHeader, SectionTitle } from "@/components/ui/surface";
import { matchesText as m } from "@/content/matches";
import { isRequestedMatch } from "@/logic/evaluate";
import { evaluateAll, getStudent } from "@/services/student";
import { trackPageView } from "@/services/tracking";

export const metadata: Metadata = { title: m.metaTitle };

function Section({ id, title, count, children }: { id: string; title: string; count: number; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <SectionTitle id={id} title={title} count={count} countLabel={m.sections.count(count)} />
      {children}
    </section>
  );
}

const EmptyLine = ({ text }: { text: string }) => <p className="rounded-2xl bg-card px-6 py-5 text-sm text-muted ring-1 ring-line/60">{text}</p>;

export default async function MatchesPage() {
  const student = await getStudent();
  if (!student) return <StartPlanPrompt page="matches" />;
  await trackPageView("matches_opened");

  const { items, currency } = await evaluateAll(student.input, student.timeZone);
  const lists = groupByList(items);
  const requestedMatches = lists.match.filter((i) => isRequestedMatch(i.card));
  const alternativeMatches = lists.match.filter((i) => !isRequestedMatch(i.card));
  const requestedAlsoWorth = lists.not_chosen.filter((i) => !i.card.programMatch.isAlternative);
  const requestedNotYet = lists.not_yet.filter((i) => !i.card.programMatch.isAlternative);
  const alternativeOther = [
    ...lists.not_chosen.filter((i) => i.card.programMatch.isAlternative),
    ...lists.not_yet.filter((i) => i.card.programMatch.isAlternative),
  ];
  const allAlternatives = [...alternativeMatches, ...alternativeOther];
  const requestedMajorLabel = majorName(student.input.majorGroup) ?? "your chosen subject";
  const health = listHealth(requestedMatches);
  const input = student.input;

  return (
    <div className="space-y-10">
      <PageHeader title={m.title} art="target" />

      {items.length === 0 ? (
        <EmptyArt art="target" title={m.empty.title} />
      ) : (
        <>
          <HealthCheck health={health} matchCount={requestedMatches.length} />

          <Section id="list-match" title={m.sections.match} count={requestedMatches.length}>
            {requestedMatches.length ? (
              <div className="grid gap-6 lg:grid-cols-2">
                {requestedMatches.map(({ record, card }) => (
                  <MatchCard key={record.university.id} record={record} card={card} student={input} currency={currency} />
                ))}
              </div>
            ) : (
              <EmptyArt art="target" title={m.empty.noMatches} />
            )}
          </Section>

          {allAlternatives.length ? (
            <section aria-labelledby="list-alternatives" className="space-y-4">
              <SectionTitle
                id="list-alternatives"
                title={m.sections.alternatives}
                count={allAlternatives.length}
                countLabel={m.sections.count(allAlternatives.length)}
              />
              <p className="rounded-2xl bg-warn-soft/60 px-5 py-4 text-sm text-ink">
                {m.sections.alternativesHint(requestedMajorLabel)}
              </p>
              <Disclosure summary={m.sections.alternativesToggle(allAlternatives.length, requestedMajorLabel)}>
                <div className="grid gap-6 pt-4 lg:grid-cols-2">
                  {allAlternatives.map(({ record, card }) => (
                    <MatchCard key={record.university.id} record={record} card={card} student={input} currency={currency} />
                  ))}
                </div>
              </Disclosure>
            </section>
          ) : null}

          {requestedAlsoWorth.length ? (
            <Section id="list-also" title={m.sections.alsoWorth} count={requestedAlsoWorth.length}>
              <div className="grid gap-6 lg:grid-cols-2">
                {requestedAlsoWorth.map(({ record, card }) => (
                  <AlsoWorthCard key={record.university.id} record={record} card={card} student={input} currency={currency} />
                ))}
              </div>
            </Section>
          ) : null}

          <Section id="list-not-yet" title={m.sections.notYet} count={requestedNotYet.length}>
            {requestedNotYet.length ? (
              <div className="grid gap-6 lg:grid-cols-2">
                {requestedNotYet.map(({ record, card }) => (
                  <NotYetCard key={record.university.id} record={record} card={card} student={input} />
                ))}
              </div>
            ) : (
              <EmptyLine text={m.notYet.empty} />
            )}
          </Section>

          <Section id="list-not-fit" title={m.sections.notFit} count={lists.not_fit.length}>
            <NotFitList items={lists.not_fit} />
          </Section>
        </>
      )}
    </div>
  );
}
