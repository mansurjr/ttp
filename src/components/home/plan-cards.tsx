// "Your plan" on Home (spec F22): three cards, one key number each. Every number comes from src/logic.
import Link from "next/link";
import type { ReactNode } from "react";
import type { IconSvgElement } from "@hugeicons/react";
import { actionText } from "@/components/next-move/describe";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";
import { homeText } from "@/content/home";
import { moneyRange } from "@/lib/format";
import type { OpportunityPath } from "@/logic/opportunities";
import type { SmallestGap } from "./derive";

const text = homeText.plan;

// Only TopTierPrep colors (globals.css). The light card uses navy text, the dark ones white.
const THEMES = {
  blue: { card: "bg-linear-to-br from-blue to-blue/75 text-white", art: "text-white/20", line: "text-white/85" },
  navy: { card: "bg-linear-to-br from-navy to-blue text-white", art: "text-white/15", line: "text-white/80" },
  light: { card: "bg-linear-to-br from-info-soft to-card text-navy ring-1 ring-inset ring-blue/10", art: "text-blue/15", line: "text-navy/75" },
} as const;

function PlanCard({ theme, icon, title, value, line, href, button }: {
  theme: keyof typeof THEMES;
  icon: IconSvgElement;
  title: string;
  value: ReactNode;
  line: string | null;
  href: string;
  button: string;
}) {
  const style = THEMES[theme];
  return (
    <li className={`relative flex min-h-60 flex-col overflow-hidden rounded-3xl p-6 shadow-sm ${style.card}`}>
      <span aria-hidden="true" className={`pointer-events-none absolute -bottom-6 -right-6 ${style.art}`}>
        <Icon icon={icon} size={136} />
      </span>
      <h3 className="relative text-base font-semibold">{title}</h3>
      <div className="relative mb-6 mt-4 min-w-0">
        {value}
        {line ? <p className={`mt-2 text-sm ${style.line}`}>{line}</p> : null}
      </div>
      <Link
        href={href}
        className="relative mt-auto inline-flex items-center gap-1.5 self-start rounded-full bg-card px-4 py-2 text-sm font-medium text-navy shadow-sm hover:bg-info-soft"
      >
        {button} <Icon icon={icons.next} size={14} />
      </Link>
    </li>
  );
}

const Big = ({ children }: { children: ReactNode }) => <p className="font-display text-4xl font-semibold leading-none tracking-tight">{children}</p>;
const Medium = ({ children }: { children: ReactNode }) => <p className="font-display text-2xl font-semibold leading-tight tracking-tight">{children}</p>;

export function PlanCards({ matches, notYet, gap, move, matchHref, className = "" }: {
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
      <ul className="mt-4 grid gap-4 md:grid-cols-3">
        <PlanCard
          theme="blue"
          icon={icons.matches}
          title={text.matches.title}
          value={<Big>{matches}</Big>}
          line={text.matches.notYet(notYet)}
          href="/matches"
          button={text.matches.button}
        />
        <PlanCard
          theme="navy"
          icon={icons.funding}
          title={text.cost.title}
          value={gap ? <Medium>{gap.atLeast ? `${t.xray.atLeast} ` : ""}{moneyRange(gap.gap)}</Medium> : <Medium>{t.xray.notConfirmed}</Medium>}
          line={gap ? text.cost.gapAt(gap.name) : matches ? null : text.cost.noMatches}
          href={gap ? `/universities/${gap.slug}` : matchHref}
          button={gap || matchHref !== "/matches" ? text.cost.button : text.cost.fallbackButton}
        />
        <PlanCard
          theme="light"
          icon={icons.nextMove}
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
