// Shown on student pages when there is no plan yet. Building a plan requires a signed-in account so we always know
// who is filling the form. A signed-in student without a plan goes straight to the form instead (user decision,
// 20 Dec 2026: after sign-in, the plan comes first), so the prompt is only for visitors who are not signed in.
import Link from "next/link";
import { redirect } from "next/navigation";
import { Art } from "@/components/ui/art";
import { BUTTON } from "@/components/ui/surface";
import { t } from "@/content/en";
import { createClient } from "@/lib/supabase/server";

type PromptPage = keyof typeof t.startPlan.pages;

/** The page the prompt stands in for, so sign-in brings the student back to it. */
const PATHS: Record<PromptPage, string> = {
  home: "/dashboard",
  matches: "/matches",
  nextMove: "/next-move",
  advisor: "/advisor",
  profile: "/profile",
};

export async function StartPlanPrompt({ page }: { page: PromptPage }) {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  if (data.user && !data.user.is_anonymous) redirect("/start");
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-3xl bg-linear-to-br from-info-soft via-card to-blue/10 px-6 py-12 text-center shadow-sm ring-1 ring-line/60">
      <Art name="cap" size="xl" eager />
      <h1 className="font-display text-2xl font-semibold text-navy">{t.startPlan.title(t.startPlan.pages[page])}</h1>
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <Link href="/start" className={BUTTON.primary}>{t.startPlan.build}</Link>
        <Link href={`/signin?next=${encodeURIComponent(PATHS[page])}`} className={BUTTON.secondary}>{t.startPlan.signIn}</Link>
      </div>
    </section>
  );
}
