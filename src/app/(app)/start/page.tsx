// "Build my plan" (spec F3). Works without an account: saving creates a private anonymous one.
// A student who already has a profile sees their answers and can change them.
import type { Metadata } from "next";
import { PlanForm } from "@/components/start/plan-form";
import { PageHeader } from "@/components/ui/surface";
import { startText as s } from "@/content/start";
import { loadBudgetCurrencies, loadFormValues } from "@/services/profile-form";

export const metadata: Metadata = { title: s.metaTitle };

export default async function StartPage() {
  const [initial, currencies] = await Promise.all([loadFormValues(), loadBudgetCurrencies()]);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={s.title} art="clipboard" />
      <PlanForm initial={initial} editing={initial != null} currencies={currencies} />
    </div>
  );
}
