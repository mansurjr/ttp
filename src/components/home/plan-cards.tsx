// "Your plan" on Home (spec F22): three cards, one key number each. Every number comes from src/logic.
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { actionText } from "@/components/next-move/describe";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";
import { homeText } from "@/content/home";
import { moneyRange, type DisplayCurrency } from "@/lib/format";
import type { OpportunityPath } from "@/logic/opportunities";
import type { SmallestGap } from "./derive";

const text = homeText.plan;

// Only TopTierPrep colors (globals.css). The light card uses navy text, the dark ones white.
const THEMES = {
  blue: { card: "bg-linear-to-br from-blue to-blue/75 text-white", line: "text-white/85" },
  navy: { card: "bg-linear-to-br from-navy-solid to-blue text-white", line: "text-white/80" },
  light: { card: "bg-linear-to-br from-info-soft to-card text-navy ring-1 ring-inset ring-blue/10", line: "text-navy/75" },
} as const;

// Decorative 3D art (public/illustrations/home, 512 px renders). Each piece leans its own way and stays still
// (no float, no hover tilt). The art is above the fold, so it loads at once.
const ART = {
  blue: { src: "/illustrations/home/matches.png", tilt: "-rotate-4" },
  navy: { src: "/illustrations/home/cost.png", tilt: "rotate-3" },
  light: { src: "/illustrations/home/next-move.png", tilt: "rotate-5" },
} as const;

// The art sits in the bottom-right corner and bleeds off it. Its width follows the card width so the object
// always stays right of the widest button ("Open Cost X-Ray"), and it hides on cards too narrow for it.
// cqw and @max-[...] measure the card's content box (card width minus the 48 px padding).
const ART_BOX =
  "pointer-events-none absolute -bottom-8 -right-6 w-[min(136px,calc(113cqw_-_138px))] sm:w-[min(168px,calc(113cqw_-_138px))] @max-[212px]:hidden";

function PlanCard({ theme, title, value, line, href, button, className = "" }: {
  theme: keyof typeof THEMES;
  title: string;
  value: ReactNode;
  line: string | null;
  href: string;
  button: string;
  className?: string;
}) {
  const style = THEMES[theme];
  const art = ART[theme];
  return (
    <li
      className={`group @container relative flex min-h-60 flex-col overflow-hidden rounded-3xl p-6 shadow-sm transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_22px_40px_-20px_color-mix(in_oklab,var(--navy)_32%,transparent)] ${style.card} ${className}`}
    >
      <span aria-hidden="true" className={ART_BOX}>
        <span className={`block transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-hover:scale-[1.04] ${art.tilt}`}>
          <Image
            src={art.src}
            alt=""
            width={512}
            height={512}
            sizes="(min-width: 640px) 168px, 136px"
            loading="eager"
            className="h-auto w-full"
          />
        </span>
      </span>
      <h3 className="relative text-base font-semibold">{title}</h3>
      <div className="relative mb-6 mt-4 min-w-0">
        {value}
        {line ? <p className={`mt-2 text-sm ${style.line}`}>{line}</p> : null}
      </div>
      <Link
        href={href}
        className={`relative mt-auto inline-flex items-center gap-1.5 self-start rounded-full px-4 py-2 text-sm font-medium shadow-sm ${
          theme === "light" ? "bg-surface text-navy hover:bg-info-soft" : "bg-white text-navy-solid hover:bg-white/90"
        }`}
      >
        {button} <Icon icon={icons.next} size={14} />
      </Link>
    </li>
  );
}

const Big = ({ children }: { children: ReactNode }) => <p className="font-display text-4xl font-semibold leading-none tracking-tight">{children}</p>;
const Medium = ({ children }: { children: ReactNode }) => <p className="font-display text-2xl font-semibold leading-tight tracking-tight">{children}</p>;

export function PlanCards({ matches, notYet, gap, move, matchHref, currency, className = "" }: {
  currency: DisplayCurrency;
  matches: number;
  notYet: number;
  gap: SmallestGap | null;
  move: OpportunityPath | null;
  /** Fallback Cost X-Ray link when no gap is known: the best match, or the Matches page. */
  matchHref: string;
  className?: string;
}) {
  return (
    <section aria-labelledby="home-plan" className={className}>
      <h2 id="home-plan" className="font-display text-xl font-semibold text-navy">{text.title}</h2>
      {/* Next to the checklist column (lg) three cards got too narrow for their buttons, so the plan goes 2 + 1 there. */}
      <ul className="mt-4 grid gap-4 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
        <PlanCard
          theme="blue"
          title={text.matches.title}
          value={<Big>{matches}</Big>}
          line={text.matches.notYet(notYet)}
          href="/matches"
          button={text.matches.button}
        />
        <PlanCard
          theme="navy"
          title={text.cost.title}
          value={gap ? <Medium>{gap.atLeast ? `${t.xray.atLeast} ` : ""}{moneyRange(gap.gap, currency)}</Medium> : <Medium>{t.xray.notConfirmed}</Medium>}
          line={gap ? text.cost.gapAt(gap.name) : matches ? null : text.cost.noMatches}
          href={gap ? `/universities/${gap.slug}` : matchHref}
          button={gap || matchHref !== "/matches" ? text.cost.button : text.cost.fallbackButton}
        />
        <PlanCard
          theme="light"
          className="lg:col-span-2 xl:col-span-1"
          title={text.move.title}
          value={move ? (
            <Big>
              +{move.opened.length}
              <span className="ml-2 font-sans text-base font-medium tracking-normal">{text.move.opens(move.opened.length)}</span>
            </Big>
          ) : null}
          line={move ? actionText(move.change) : text.move.none}
          href="/next-move"
          button={text.move.button}
        />
      </ul>
    </section>
  );
}
