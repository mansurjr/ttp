// "Build my plan" (spec F3). Works without an account: saving creates a private anonymous one.
// A student who already has a profile sees their answers and can change them.
import type { Metadata } from "next";
import { PlanForm } from "@/components/start/plan-form";
import { startText as s } from "@/content/start";
import { loadFormValues } from "@/services/profile-form";

export const metadata: Metadata = { title: s.metaTitle };

export default async function StartPage() {
  const initial = await loadFormValues();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-navy">{s.title}</h1>
        <p className="mt-2 text-muted">{initial ? s.editIntro : s.intro}</p>
      </header>
      <PlanForm initial={initial} editing={initial != null} />
    </div>
  );
}
