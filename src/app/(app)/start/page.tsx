// "Build my plan" (spec F3): requires a real signed-in account so we always know who is filling the form.
// A student who already has a profile sees their answers and can change them.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlanForm } from "@/components/start/plan-form";
import { PageHeader } from "@/components/ui/surface";
import { startText as s } from "@/content/start";
import { createClient } from "@/lib/supabase/server";
import { loadBudgetCurrencies, loadPlanForm } from "@/services/profile-form";

export const metadata: Metadata = { title: s.metaTitle };

const HERE = encodeURIComponent("/start");

export default async function StartPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    redirect(`/signup?next=${HERE}`);
  }
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user || user.is_anonymous || !user.email) {
    redirect(`/signup?next=${HERE}`);
  }

  const [loaded, currencies] = await Promise.all([loadPlanForm(), loadBudgetCurrencies()]);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={s.title} art="clipboard" />
      <PlanForm
        initial={loaded?.values ?? null}
        editing={loaded != null}
        currencies={currencies}
        draftScope={`${user.id}:${loaded?.updatedAt ?? "new"}`}
      />
    </div>
  );
}
