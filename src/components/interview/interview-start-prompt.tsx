// Shown on Interview practice when there is no plan yet: the same pattern as StartPlanPrompt
// (src/components/ui/start-plan-prompt.tsx), with this page's name and return path.
import Link from "next/link";
import { Art } from "@/components/ui/art";
import { BUTTON } from "@/components/ui/surface";
import { t } from "@/content/en";
import { interviewText } from "@/content/interview";
import { getAccount } from "@/lib/supabase/account";

export async function InterviewStartPrompt() {
  const account = await getAccount();
  const signedIn = Boolean(account && !account.anonymous && account.email);

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-3xl bg-linear-to-br from-info-soft via-card to-blue/10 px-6 py-12 text-center shadow-sm ring-1 ring-line/60">
      <Art name="chat" size="xl" eager />
      <h1 className="font-display text-2xl font-semibold text-navy">{t.startPlan.title(interviewText.pageName)}</h1>
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <Link href="/start" className={BUTTON.primary}>{t.startPlan.build}</Link>
        {signedIn ? null : (
          <Link href={`/signin?next=${encodeURIComponent("/interview")}`} className={BUTTON.secondary}>{t.startPlan.signIn}</Link>
        )}
      </div>
    </section>
  );
}
