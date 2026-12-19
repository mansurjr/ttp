// Landing page (spec F1). Public: a new visitor reaches real results in under 30 seconds without typing.
import { Icon, icons } from "@/components/ui/icons";
import { Suspense } from "react";
import { CostXrayExample, CostXraySkeleton } from "@/components/home/cost-xray-example";
import { HeroActions, HeroActionsSkeleton } from "@/components/home/hero-actions";
import { Card } from "@/components/ui/ui";
import { landingText as text } from "@/content/home";

export default function LandingPage() {
  return (
    <div className="space-y-12">
      <section className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start">
        <div className="space-y-6 pt-2 lg:pt-8">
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

      {/* Links to TopTierPrep courses (spec F1). */}
      <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-navy">{text.prepTitle}</h2>
          <p className="mt-1 text-sm text-muted">{text.prepText}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {text.prepLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-navy hover:border-blue hover:text-blue"
            >
              {link.label} <Icon icon={icons.external} size={13} />
            </a>
          ))}
        </div>
      </Card>
    </div>
  );
}
