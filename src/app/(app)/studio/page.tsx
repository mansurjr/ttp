// Studio: the essay list (spec 2.6 Part 1 "Essay list"). The rows come from the student's universities and their
// "What you must send" parts (spec 5.6); this page only lays them out (src/logic/studio-list.ts decides).
import type { Metadata } from "next";
import Link from "next/link";
import { EssayGroups, EssaySummary, NewEssayForm } from "@/components/studio/essay-list";
import { OwnWorkNote } from "@/components/studio/studio-frame";
import { StudioStartPrompt } from "@/components/studio/studio-start-prompt";
import { BUTTON, EmptyArt, PageHeader, SectionTitle } from "@/components/ui/surface";
import { studioUi } from "@/content/studio";
import { listStudioEssays } from "@/services/essays";

export const metadata: Metadata = { title: studioUi.metaTitle };

export default async function StudioPage() {
  const list = await listStudioEssays();
  if (!list.ok && list.error === "no_student") return <StudioStartPrompt />;
  // Any other failure shows the error state of the route (error.tsx), never database text.
  if (!list.ok) throw new Error("studio-list");
  const { groups, summary } = list.data;
  const hasRows = groups.some((g) => g.rows.length > 0);

  return (
    <div className="space-y-8">
      <PageHeader title={studioUi.title} art="clipboard" />
      <OwnWorkNote />
      {hasRows ? (
        <section aria-labelledby="studio-essays" className="space-y-5">
          <SectionTitle id="studio-essays" title={studioUi.list.title} />
          <EssaySummary summary={summary} />
          <EssayGroups groups={groups} />
        </section>
      ) : (
        <EmptyArt art="clipboard" title={studioUi.list.empty} action={<Link href="/matches" className={BUTTON.primary}>{studioUi.list.openMatches}</Link>} />
      )}
      <NewEssayForm groups={groups} />
    </div>
  );
}
