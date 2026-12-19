// Shown on student pages when there is no plan yet, instead of a silent redirect.
// Hides "Sign in" when the user is already authenticated so they go straight to /start without bouncing.
import Link from "next/link";
import { Art } from "@/components/ui/art";
import { BUTTON } from "@/components/ui/surface";
import { t } from "@/content/en";
import { getAccount } from "@/lib/supabase/account";

type PromptPage = keyof typeof t.startPlan.pages;

const PATHS: Record<PromptPage, string> = {
  home: "/dashboard",
  matches: "/matches",
  nextMove: "/next-move",
  advisor: "/advisor",
  profile: "/profile",
};

export async function StartPlanPrompt({ page }: { page: PromptPage }) {
  const account = await getAccount();
  const signedIn = Boolean(account && !account.anonymous && account.email);

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-3xl bg-linear-to-br from-info-soft via-card to-blue/10 px-6 py-12 text-center shadow-sm ring-1 ring-line/60">
      <Art name="cap" size="xl" eager />
      <h1 className="font-display text-2xl font-semibold text-navy">{t.startPlan.title(t.startPlan.pages[page])}</h1>
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <Link href="/start" className={BUTTON.primary}>{t.startPlan.build}</Link>
        {signedIn ? null : (
          <Link href={`/signin?next=${encodeURIComponent(PATHS[page])}`} className={BUTTON.secondary}>{t.startPlan.signIn}</Link>
        )}
      </div>
    </section>
  );
}
