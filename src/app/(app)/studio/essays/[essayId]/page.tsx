// Saved essay editor page (spec 2.6 Part 1, 3.1): loads one saved essay owned by this student and its latest version.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { rowName } from "@/components/studio/essay-list";
import { BackToList, EssayHeader, OwnWorkNote } from "@/components/studio/studio-frame";
import { StudioStartPrompt } from "@/components/studio/studio-start-prompt";
import { Workspace } from "@/components/studio/workspace";
import { studioUi } from "@/content/studio";
import { findEssayRow, ownEssayRow } from "@/logic/studio-row";
import { listStudioEssays } from "@/services/essays";
import { loadEssay, loadEssayVersion } from "@/services/essays-versions";

export const metadata: Metadata = { title: studioUi.metaTitle };

const EssayId = z.uuid();

export default async function EssayDetailPage({ params }: { params: Promise<{ essayId: string }> }) {
  const { essayId } = await params;
  const parsedId = EssayId.safeParse(essayId);
  if (!parsedId.success) notFound();

  const [essayRes, listRes] = await Promise.all([loadEssay(parsedId.data), listStudioEssays()]);
  if ((!essayRes.ok && essayRes.error === "no_student") || (!listRes.ok && listRes.error === "no_student")) {
    return <StudioStartPrompt />;
  }
  if (!essayRes.ok) {
    if (essayRes.error === "not_found" || essayRes.error === "invalid") notFound();
    throw new Error("studio-essay");
  }
  if (!listRes.ok) throw new Error("studio-list");

  const essay = essayRes.data;
  const latestRes = essay.versions.length > 0 ? await loadEssayVersion({ essayId: essay.id }) : null;
  const latest = latestRes && latestRes.ok ? latestRes.data : null;

  const found = findEssayRow(listRes.data.groups, { essayId: essay.id });
  const row = found?.row ?? {
    ...ownEssayRow(essay.kind, essay.universityId),
    essayId: essay.id,
    partId: essay.partId,
    slot: essay.slot,
    focus: essay.focus,
    title: essay.title,
    limit: essay.ownLimit ? { ...essay.ownLimit, origin: "student" as const } : null,
    status: essay.status,
  };
  const university = found?.group.university ?? null;
  const deadline = found?.group.deadline ?? null;

  return (
    <div className="space-y-6">
      <BackToList />
      <EssayHeader
        title={rowName(row)}
        university={university ? { name: university.name, slug: university.slug } : null}
        deadline={deadline}
        status={essay.status}
      />
      <OwnWorkNote />
      <Workspace row={row} universityId={essay.universityId} essay={essay} latest={latest} />
    </div>
  );
}
