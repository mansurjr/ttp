// Shown on student pages when there is no plan yet, instead of a silent redirect.
// No demo student any more (user decision, 19 Dec 2026): the visitor builds a plan (no account needed) or signs in.
import Link from "next/link";
import { Art } from "@/components/ui/art";
import { BUTTON } from "@/components/ui/surface";
import { t } from "@/content/en";

type PromptPage = keyof typeof t.startPlan.pages;

/** The page the prompt stands in for, so sign-in brings the student back to it. */
const PATHS: Record<PromptPage, string> = {
  home: "/dashboard",
  matches: "/matches",
  nextMove: "/next-move",
  advisor: "/advisor",
  profile: "/profile",
};

export function StartPlanPrompt({ page }: { page: PromptPage }) {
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
