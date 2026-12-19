// My Profile (spec F8): the student's main facts, then the AI profile report. The facts show at once; the report
// streams in behind a skeleton, because a new report can take a few seconds to write.
import type { Metadata } from "next";
import { Suspense } from "react";
import { toAiProfile, type ProfileRows } from "@/ai/profile";
import { ProfileFacts } from "@/components/profile/profile-facts";
import { ReportPanel } from "@/components/profile/report-panel";
import { ReportSkeleton } from "@/components/profile/profile-skeleton";
import type { ReportState } from "@/components/profile/types";
import { StartDemoPrompt } from "@/components/ui/start-demo-prompt";
import { PageHeader } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { profileText as p } from "@/content/profile";
import { loadProfileRows } from "@/services/advisor-tools";
import { loadProfileReport } from "@/services/report";
import { getStudent, type Student } from "@/services/student";

export const metadata: Metadata = { title: p.metaTitle };

/** The student and rows come from the page, so the report does not read them a second time. */
async function Report({ student, rows }: { student: Student; rows: ProfileRows }) {
  let initial: ReportState;
  try {
    initial = await loadProfileReport({ student, rows });
  } catch (error) {
    console.error("[report] could not load the report:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    initial = { status: "busy" };
  }
  return <ReportPanel initial={initial} />;
}

export default async function ProfilePage() {
  const student = await getStudent();
  if (!student) return <StartDemoPrompt page="your profile" />;
  const rows = await loadProfileRows(student.profileId);
  if (!rows) return <StartDemoPrompt page="your profile" />;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <PageHeader title={p.title} tip={p.tip}>
        {student.isDemo ? <Badge tone="info">{p.demoBadge}</Badge> : null}
      </PageHeader>
      <ProfileFacts profile={toAiProfile(rows)} />
      <Suspense fallback={<ReportSkeleton />}>
        <Report student={student} rows={rows} />
      </Suspense>
    </div>
  );
}
