// The top of Home (spec F22): a greeting and one clear next step.
import Link from "next/link";
import { Icon, icons } from "@/components/ui/icons";
import { Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { homeText as text } from "@/content/home";
import type { PartOfDay } from "./derive";

export function Hero({ part, firstName, isDemo, className = "" }: { part: PartOfDay; firstName: string | null; isDemo: boolean; className?: string }) {
  // A demo copy keeps its fictional name in the profile; the greeting uses a short form of it.
  const name = isDemo ? text.greeting.demoName : firstName?.trim() || null;

  return (
    <section className={`relative overflow-hidden rounded-3xl border border-line/70 bg-linear-to-br from-info-soft via-card to-blue/10 px-6 py-8 shadow-sm sm:px-10 sm:py-10 ${className}`}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 hidden h-48 w-48 items-center justify-center rounded-full bg-card/70 text-blue/25 sm:flex">
        <Icon icon={icons.fit} size={104} />
      </span>

      <div className="relative">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-navy sm:text-4xl">
          {text.greeting.line(text.greeting[part], name)}
        </h1>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
          <Link href="/start" className="inline-flex items-center justify-center bg-blue px-6 py-3 text-sm text-white shadow-sm">
            {isDemo ? text.buildPlan : text.editPlan}
          </Link>
          <Link href="/matches" className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-navy hover:text-blue">
            {text.openMatches} <Icon icon={icons.next} size={15} />
          </Link>
          {isDemo ? <span className="self-center"><Badge tone="info">{t.demoName}</Badge></span> : null}
        </div>
      </div>
    </section>
  );
}
