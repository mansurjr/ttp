// New essay editor page (spec 2.6 Part 1, 3.1): opens either for a university's "What you must send" part
// (?part=<uuid>&slot=<n>) or for an essay the student starts on their own (?kind=...&university=...).
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { STUDIO_PATHS } from "@/components/studio/application-check-hrefs";
import { rowName } from "@/components/studio/essay-list";
import { BackToList, EssayHeader, OwnWorkNote } from "@/components/studio/studio-frame";
import { StudioStartPrompt } from "@/components/studio/studio-start-prompt";
import { Workspace } from "@/components/studio/workspace";
import { studioText, studioUi } from "@/content/studio";
import { practiceEssay } from "@/services/essay-examples";
import { ESSAY_KINDS, type EssayKind } from "@/logic/essay-kinds";
import { findEssayRow, ownEssayRow } from "@/logic/studio-row";
import { listStudioEssays } from "@/services/essays";

export const metadata: Metadata = { title: studioUi.metaTitle };

const Uuid = z.uuid();
const Slot = z.coerce.number().int().min(1).max(20);
const Kind = z.enum(ESSAY_KINDS);

const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

export default async function NewEssayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const list = await listStudioEssays();
  if (!list.ok && list.error === "no_student") return <StudioStartPrompt />;
  if (!list.ok) throw new Error("studio-new");

  const params = await searchParams;
  const rawPart = first(params.part);
  const rawSlot = first(params.slot);
  const rawKind = first(params.kind);
  const rawUniversity = first(params.university);

  const { groups } = list.data;

  if (rawPart) {
    const partId = Uuid.safeParse(rawPart);
    const slot = Slot.safeParse(rawSlot ?? "1");
    if (!partId.success || !slot.success) notFound();
    const found = findEssayRow(groups, { partId: partId.data, slot: slot.data });
    if (!found) notFound();
    if (found.row.essayId) redirect(STUDIO_PATHS.essay(found.row.essayId));

    const { group, row } = found;
    return (
      <div className="space-y-6">
        <BackToList />
        <EssayHeader
          title={rowName(row)}
          university={group.university ? { name: group.university.name, slug: group.university.slug } : null}
          deadline={group.deadline}
          status={row.status}
        />
        <OwnWorkNote />
        <Workspace row={row} universityId={group.university?.id ?? null} essay={null} latest={null} />
      </div>
    );
  }

  const parsedKind = rawKind ? Kind.safeParse(rawKind) : null;
  if (first(params.practice) === "1" && parsedKind?.success && !rawUniversity) {
    const { row, draft, university } = practiceEssay(parsedKind.data);
    return (
      <div className="space-y-6">
        <BackToList />
        <EssayHeader title={rowName(row)} university={university} deadline={null} status={row.status} />
        <p className="rounded-xl bg-info-soft px-4 py-3 text-sm leading-6 text-ink">{studioText.ai.practiceDraft}</p>
        <Workspace key={row.key} row={row} universityId={university?.id ?? null} essay={null} latest={null} practiceDraft={draft} />
      </div>
    );
  }
  const kind: EssayKind = parsedKind?.success ? parsedKind.data : "personal_statement";
  const parsedUniversity = rawUniversity ? Uuid.safeParse(rawUniversity) : null;
  const matchedGroup = parsedUniversity?.success
    ? groups.find((g) => g.university?.id === parsedUniversity.data) ?? null
    : null;
  const university = matchedGroup?.university ?? null;
  const row = ownEssayRow(kind, university?.id ?? null);

  return (
    <div className="space-y-6">
      <BackToList />
      <EssayHeader
        title={rowName(row)}
        university={university ? { name: university.name, slug: university.slug } : null}
        deadline={matchedGroup?.deadline ?? null}
        status={row.status}
      />
      <OwnWorkNote />
      <Workspace row={row} universityId={university?.id ?? null} essay={null} latest={null} />
    </div>
  );
}
