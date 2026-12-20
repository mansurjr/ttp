// Next Best Move (spec 2.4, F29): which single change opens the most real options.
// All numbers come from the Opportunity Engine (src/logic/opportunities.ts); this page only lays out cards.
import type { Metadata } from "next";
import { actionText, pathsWithGain } from "@/components/next-move/describe";
import { PathCard } from "@/components/next-move/path-card";
import { SituationToday } from "@/components/next-move/situation-today";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { EmptyArt, PageHeader, Panel, SectionTitle } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { nm } from "@/content/next-move";
import type { PathKind } from "@/logic/opportunities";
import { loadNextMove } from "@/services/next-move";
import { trackPageView } from "@/services/tracking";

export const metadata: Metadata = { title: `${nm.title} | TopTierPrep AI` };

// Spec 2.4 screen: cards grouped as Scores / Countries / Timing / Program.
const SECTIONS: PathKind[] = ["scores", "countries", "timing", "program"];

export default async function NextMovePage() {
  const data = await loadNextMove();
  if (!data) return <StartPlanPrompt page="nextMove" />;
  await trackPageView("next_move_opened");

  const { student, result, countryNames, chosenPaths, sources } = data;
  const ctx = { currency: data.currency, wanted: student.input.wantedCountries.map((code) => countryNames[code] ?? code) };
  const chosenIds = new Set(chosenPaths.map((p) => p.pathId).filter((id): id is string => Boolean(id)));
  const paths = pathsWithGain(result.paths);
  // The first path is the best one only if it opens a program for this start year.
  const best = paths[0]?.opened.length ? paths[0] : null;
  const rest = paths.filter((p) => p !== best);

  return (
    <div className="space-y-10">
      <PageHeader title={nm.title} art="road" />

      {data.universityCount === 0 ? (
        <EmptyArt art="road" title={nm.empty} />
      ) : (
        <>
          <SituationToday
            input={student.input}
            budgetKnown={student.budgetKnown}
            today={result.today}
            budgetUsdCents={data.budgetUsdCents}
            rateDate={data.rateDate}
            testStatuses={student.testStatuses}
          />

          {chosenPaths.length ? (
            <Panel ring="accent" labelledBy="chosen-paths-title" className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="chosen-paths-title" className="font-display text-lg font-semibold text-navy">{nm.chosenBannerTitle}</h2>
                <Badge tone="ok">{chosenPaths.length}</Badge>
              </div>
              <p className="text-sm text-muted">{nm.chosenBannerLead}</p>
              <ul className="flex flex-wrap gap-2">
                {chosenPaths.map((cp) => (
                  <li key={cp.id} className="rounded-full bg-ok-soft px-3.5 py-1.5 text-sm font-medium text-ok">
                    {cp.change ? actionText(cp.change) : cp.pathId ?? cp.scenarioType}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {best ? (
            <PathCard path={best} best chosen={chosenIds.has(best.id)} sources={sources} ctx={ctx} />
          ) : (
            <Panel>
              <p className="text-sm text-ink">{paths.length ? nm.noBest : nm.noPaths}</p>
            </Panel>
          )}

          {SECTIONS.map((kind) => {
            const sectionPaths = rest.filter((p) => p.kind === kind);
            if (!sectionPaths.length) return null;
            return (
              <section key={kind} aria-labelledby={`section-${kind}`} className="space-y-4">
                <SectionTitle id={`section-${kind}`} title={nm.sections[kind]} />
                <div className="grid gap-6 lg:grid-cols-2">
                  {sectionPaths.map((path) => (
                    <PathCard key={path.id} path={path} chosen={chosenIds.has(path.id)} sources={sources} ctx={ctx} />
                  ))}
                </div>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
