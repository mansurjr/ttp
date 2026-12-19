// Landing page (spec F1). Public: a new visitor reaches real results in under 30 seconds without typing.
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CostXrayExample, CostXraySkeleton } from "@/components/home/cost-xray-example";
import { HeroActions, HeroActionsSkeleton } from "@/components/home/hero-actions";
import { Card } from "@/components/ui/ui";
import { AFTER_SIGN_IN } from "@/config/auth";
import { landingText as text } from "@/content/home";
import { getStudent } from "@/services/student";

export default async function LandingPage() {
  // Home is the student's start page; the landing page is for visitors.
  if (await getStudent()) redirect(AFTER_SIGN_IN);
  return (
    <div className="space-y-12">
      <section className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="space-y-6 pt-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue">{text.eyebrow}</p>
          <h1 className="text-3xl font-semibold leading-tight text-navy sm:text-4xl">{text.headline}</h1>
          <p className="max-w-xl text-base leading-7 text-muted">{text.subheadline}</p>
          {/* The buttons read the session, so they stream in while the rest of the page shows. */}
          <Suspense fallback={<HeroActionsSkeleton />}>
            <HeroActions />
          </Suspense>
        </div>
        <Suspense fallback={<CostXraySkeleton />}>
          <CostXrayExample />
        </Suspense>
      </section>

      {/* How it works in 4 steps (spec 1.2). */}
      <section aria-labelledby="steps-title">
        <h2 id="steps-title" className="mb-4 text-xl font-semibold text-navy">{text.stepsTitle}</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {text.steps.map((step, i) => (
            <li key={step.title}>
              <Card className="h-full">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-info-soft text-sm font-semibold text-blue">{i + 1}</span>
                <h3 className="mt-3 text-base font-semibold text-navy">{step.title}</h3>
                <p className="mt-1 text-sm text-muted">{step.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
