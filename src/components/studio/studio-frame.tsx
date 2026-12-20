// Shared parts of the Studio pages: the "own work" line that every Studio screen shows (spec 2.6 "The one rule"),
// the essay page header, and the loading shapes (spec 3.3).
import Link from "next/link";
import { Icon, icons } from "@/components/ui/icons";
import { PageHeaderSkeleton, Skeleton, SkeletonTheme } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/surface";
import { studioText, studioUi } from "@/content/studio";
import type { DeadlineInfo, EssayStatus } from "@/logic/studio-list";
import { StatusLabel } from "./essay-list";

export function OwnWorkNote() {
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-card px-5 py-4 text-sm leading-6 text-ink ring-1 ring-line/60">
      <Icon icon={icons.info} size={18} className="mt-0.5 text-info" />
      {studioText.ownWork}
    </p>
  );
}

export function BackToList() {
  return (
    <Link href="/studio" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-blue hover:underline">
      <Icon icon={icons.back} size={16} />
      {studioUi.editor.back}
    </Link>
  );
}

export function EssayHeader({ title, university, deadline, status }: {
  title: string;
  university: { name: string; slug: string } | null;
  deadline: DeadlineInfo | null;
  status: EssayStatus;
}) {
  return (
    <PageHeader title={title} art="clipboard">
      {university ? (
        <Link href={`/universities/${university.slug}`} className="inline-flex min-h-11 items-center text-sm font-medium text-navy hover:text-blue hover:underline">
          {university.name}
        </Link>
      ) : null}
      {university ? (
        <span className="inline-flex items-center gap-1.5 text-sm text-ink">
          <Icon icon={icons.calendar} size={16} />
          {deadline ? studioText.deadline.daysLeft(deadline.daysLeft) : studioText.deadline.none}
        </span>
      ) : null}
      <StatusLabel status={status} />
    </PageHeader>
  );
}

export function StudioListSkeleton() {
  return (
    <SkeletonTheme>
      <div className="space-y-8" aria-busy="true">
        <PageHeaderSkeleton />
        <Skeleton height={56} borderRadius="1rem" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={76} borderRadius="1rem" />)}
        </div>
        {[0, 1].map((i) => <Skeleton key={i} height={200} borderRadius="1rem" />)}
      </div>
    </SkeletonTheme>
  );
}

export function EssaySkeleton() {
  return (
    <SkeletonTheme>
      <div className="space-y-6" aria-busy="true">
        <Skeleton height={44} width={120} />
        <PageHeaderSkeleton />
        <Skeleton height={56} borderRadius="1rem" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div className="space-y-4">
            <Skeleton height={140} borderRadius="1rem" />
            <Skeleton height={320} borderRadius="1rem" />
          </div>
          <Skeleton height={420} borderRadius="1rem" />
        </div>
      </div>
    </SkeletonTheme>
  );
}
