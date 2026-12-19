// Matches (spec F5, 3.1): three lists, Where You Stand bars and the list health check.
// Every number comes from src/logic through evaluateAll; this page only sorts cards into sections.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AlsoWorthCard } from "@/components/matches/also-worth";
import { groupByList, listHealth } from "@/components/matches/derive";
import { HealthCheck } from "@/components/matches/health-check";
import { MatchCard } from "@/components/matches/match-card";
import { NotFitList } from "@/components/matches/not-fit-list";
import { NotYetCard } from "@/components/matches/not-yet-card";
import { StartDemoPrompt } from "@/components/ui/start-demo-prompt";
import { PageHeader, Panel, SectionTitle } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { evaluateAll, getStudent } from "@/services/student";
import { trackPageView } from "@/services/tracking";

export const metadata: Metadata = { title: m.metaTitle };

function Section({ id, title, help, count, children }: { id: string; title: string; help: string; count: number; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <SectionTitle id={id} title={title} tip={help} count={count} countLabel={m.sections.count(count)} />
      {children}
    </section>
  );
}

const EmptyLine = ({ text }: { text: string }) => <p className="rounded-2xl bg-card px-6 py-5 text-sm text-muted ring-1 ring-line/60">{text}</p>;

export default async function MatchesPage() {
  const student = await getStudent();
  if (!student) return <StartDemoPrompt page="your Matches" />;
  await trackPageView("matches_opened");

  const { items, rateDates } = await evaluateAll(student.input);
  const lists = groupByList(items);
  const health = listHealth(lists.match);
  const input = student.input;

  return (
    <div className="space-y-10">
      <PageHeader title={m.title} tip={m.tip}>
        {student.isDemo ? <Badge tone="info">{m.demoBadge}</Badge> : null}
      </PageHeader>

      {items.length === 0 ? (
        <Panel>
          <h2 className="font-display text-lg font-semibold text-navy">{m.empty.title}</h2>
          <p className="mt-1 text-sm text-muted">{m.empty.text}</p>
        </Panel>
      ) : (
        <>
          <HealthCheck health={health} matchCount={lists.match.length} />

          <Section id="list-match" title={m.sections.match} help={m.sections.matchHelp} count={lists.match.length}>
            {lists.match.length ? (
              <div className="grid gap-6 lg:grid-cols-2">
                {lists.match.map(({ record, card }) => (
                  <MatchCard key={record.university.id} record={record} card={card} student={input} rateDates={rateDates} />
                ))}
              </div>
            ) : (
              <EmptyLine text={m.empty.noMatches} />
            )}
          </Section>

          {lists.not_chosen.length ? (
            <Section id="list-also" title={m.sections.alsoWorth} help={m.sections.alsoWorthHelp} count={lists.not_chosen.length}>
              <div className="grid gap-6 lg:grid-cols-2">
                {lists.not_chosen.map(({ record, card }) => (
                  <AlsoWorthCard key={record.university.id} record={record} card={card} student={input} rateDates={rateDates} />
                ))}
              </div>
            </Section>
          ) : null}

          <Section id="list-not-yet" title={m.sections.notYet} help={m.sections.notYetHelp} count={lists.not_yet.length}>
            {lists.not_yet.length ? (
              <div className="grid gap-6 lg:grid-cols-2">
                {lists.not_yet.map(({ record, card }) => (
                  <NotYetCard key={record.university.id} record={record} card={card} student={input} />
                ))}
              </div>
            ) : (
              <EmptyLine text={m.notYet.empty} />
            )}
          </Section>

          <Section id="list-not-fit" title={m.sections.notFit} help={m.sections.notFitHelp} count={lists.not_fit.length}>
            <NotFitList items={lists.not_fit} />
          </Section>
        </>
      )}
    </div>
  );
}
