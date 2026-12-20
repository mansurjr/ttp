// My Profile (spec F8): the student's main facts, then the AI profile report, then account actions (settings + Sign out).
// The facts show at once; the report streams in behind a skeleton, because a new report can take a few seconds to write.
import type { Metadata } from "next";
import { Suspense } from "react";
import { toAiProfile, type ProfileRows } from "@/ai/profile";
import { ProfileAccountCard } from "@/components/profile/account-actions";
import { ActivitiesPanel } from "@/components/profile/activities-panel";
import { ProfileFacts } from "@/components/profile/profile-facts";
import { ReportPanel } from "@/components/profile/report-panel";
import { ReportSkeleton } from "@/components/profile/profile-skeleton";
import type { ReportState } from "@/components/profile/types";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { PageHeader } from "@/components/ui/surface";
import { profileText as p } from "@/content/profile";
import { getAccount } from "@/lib/supabase/account";
import { createClient } from "@/lib/supabase/server";
import type { SavedActivity } from "./actions";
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
  const [student, account] = await Promise.all([getStudent(), getAccount()]);
  const signedIn = account && !account.anonymous && account.email ? account : null;
  const rows = student ? await loadProfileRows(student.profileId) : null;

  if (!student || !rows) {
    if (!signedIn?.email) return <StartPlanPrompt page="profile" />;
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <StartPlanPrompt page="profile" />
        <ProfileAccountCard email={signedIn.email} firstName={signedIn.firstName} />
      </div>
    );
  }

  const db = await createClient();
  const { data: activityRows } = await db
    .from("activities")
    .select("id, name, category, role, description, hours_per_week, weeks_per_year")
    .eq("profile_id", student.profileId)
    .order("sort_order")
    .order("name")
    .returns<SavedActivity[]>();
  const activities: SavedActivity[] = (activityRows ?? []).map((item) => ({
    ...item,
    hours_per_week: item.hours_per_week != null ? Number(item.hours_per_week) : null,
  }));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <PageHeader title={p.title} art="idCard" />
      <ProfileFacts profile={toAiProfile(rows)} />
      <Suspense fallback={<ReportSkeleton />}>
        <Report student={student} rows={rows} />
      </Suspense>
      <ActivitiesPanel initial={activities} />
      {signedIn?.email ? <ProfileAccountCard email={signedIn.email} firstName={signedIn.firstName} /> : null}
    </div>
  );
}
