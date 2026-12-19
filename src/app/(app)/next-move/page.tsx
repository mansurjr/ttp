// Next Best Move (spec 2.4, F29): which single change opens the most real options.
// All numbers come from the Opportunity Engine (src/logic/opportunities.ts); this page only lays out cards.
import type { Metadata } from "next";
import { pathsWithGain } from "@/components/next-move/describe";
import { PathCard } from "@/components/next-move/path-card";
import { SituationToday } from "@/components/next-move/situation-today";
import { StartDemoPrompt } from "@/components/ui/start-demo-prompt";
import { EmptyArt, PageHeader, Panel, SectionTitle } from "@/components/ui/surface";
import { nm } from "@/content/next-move";
import type { PathKind } from "@/logic/opportunities";
import { loadNextMove } from "@/services/next-move";
import { trackPageView } from "@/services/tracking";

export const metadata: Metadata = { title: `${nm.title} | TopTierPrep AI` };

// Spec 2.4 screen: cards grouped as Scores / Countries / Timing / Program.
const SECTIONS: PathKind[] = ["scores", "countries", "timing", "program"];

export default async function NextMovePage() {
  const data = await loadNextMove();
  if (!data) return <StartDemoPrompt page="your Next Best Move" />;
  await trackPageView("next_move_opened");

  const { student, result, countryNames } = data;
  const ctx = { wanted: student.input.wantedCountries.map((code) => countryNames[code] ?? code) };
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
          <SituationToday input={student.input} budgetKnown={student.budgetKnown} today={result.today} budgetUsdCents={data.budgetUsdCents} />

          {best ? (
            <PathCard path={best} best ctx={ctx} />
          ) : (
            <Panel>
              <p className="text-sm text-ink">{paths.length ? nm.noBest : nm.noPaths}</p>
            </Panel>
          )}

          {SECTIONS.map((kind) => {
            const paths = rest.filter((p) => p.kind === kind);
            if (!paths.length) return null;
            return (
              <section key={kind} aria-labelledby={`section-${kind}`} className="space-y-4">
                <SectionTitle id={`section-${kind}`} title={nm.sections[kind]} />
                <div className="grid gap-6 lg:grid-cols-2">
                  {paths.map((path) => <PathCard key={path.id} path={path} ctx={ctx} />)}
                </div>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}
