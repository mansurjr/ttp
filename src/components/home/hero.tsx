// The top of Home (spec F22): a greeting and one clear next step, with the 3D greeting art on the right.
import Link from "next/link";
import { Art } from "@/components/ui/art";
import { Icon, icons } from "@/components/ui/icons";
import { Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { homeText as text } from "@/content/home";
import type { PartOfDay } from "./derive";

// Phones: the art sits in the flow above the greeting, tucked into the top-right corner.
// From sm: it fills the right 42% of the card and bleeds off the bottom edge, while the text keeps the left 56%,
// so the objects never sit under the greeting or the buttons.
const ART_BOX =
  "-mr-3 -mt-2 mb-1 ml-auto h-28 w-32 sm:absolute sm:-bottom-5 sm:right-3 sm:top-5 sm:m-0 sm:h-auto sm:w-[42%] sm:max-w-[22rem]";

export function Hero({ part, firstName, isDemo, className = "" }: { part: PartOfDay; firstName: string | null; isDemo: boolean; className?: string }) {
  // The demo is named once, in the quiet badge below; the greeting itself has no name then ("Good evening").
  const name = isDemo ? null : firstName?.trim() || null;

  return (
    <section
      className={`relative flex flex-col overflow-hidden rounded-3xl border border-line/70 bg-linear-to-br from-info-soft via-card to-blue/10 px-6 pb-8 pt-5 shadow-sm sm:min-h-56 sm:justify-center sm:px-10 sm:py-10 ${className}`}
    >
      <Art
        name="greeting"
        size="custom"
        sizes="(min-width: 640px) 352px, 128px"
        eager
        className={ART_BOX}
        imgClassName="object-right-bottom"
      />

      <div className="relative sm:max-w-[56%]">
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
          {/* The one quiet demo note in the app: other pages do not repeat it. */}
          {isDemo ? <span className="self-center"><Badge tone="info">{t.demoName}</Badge></span> : null}
        </div>
      </div>
    </section>
  );
}
