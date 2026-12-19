// Calm building blocks for the student screens: large white panels with a soft shadow, big numbers with a
// small label under them, pill buttons and a quiet info icon instead of grey helper sentences.
// Colors come only from the theme tokens in globals.css (spec 3.2).
import type { ReactNode } from "react";
import { Icon, icons } from "@/components/ui/icons";

/** Soft navy shadow, no hard border. */
const SOFT_SHADOW =
  "shadow-[0_1px_2px_color-mix(in_oklch,var(--navy)_5%,transparent),0_12px_32px_-16px_color-mix(in_oklch,var(--navy)_18%,transparent)]";

const PANEL_BASE = `rounded-2xl bg-card p-6 ${SOFT_SHADOW}`;
/** The outline of a panel: quiet by default, blue for a highlighted one (the best move, a Hidden Gem). */
const PANEL_RING = { quiet: "ring-1 ring-line/60", accent: "ring-2 ring-blue/25", strong: "ring-2 ring-blue" } as const;

export const PANEL = `${PANEL_BASE} ${PANEL_RING.quiet}`;

/** A soft grey block inside a panel (stats, list rows). No border. */
export const TILE = "rounded-xl bg-page p-4";

const PILL = "inline-flex items-center justify-center gap-1.5 rounded-full text-sm font-medium";
export const BUTTON = {
  primary: `${PILL} bg-blue px-5 py-2.5 text-white`,
  primarySmall: `${PILL} bg-blue px-4 py-2 text-white`,
  secondary: `${PILL} border border-line bg-card px-5 py-2.5 text-navy hover:border-blue hover:text-blue`,
  link: "inline-flex items-center gap-1 text-sm font-medium text-blue hover:underline",
};

export function Panel({ children, className = "", id, labelledBy, ring = "quiet" }: {
  children: ReactNode;
  className?: string;
  id?: string;
  labelledBy?: string;
  ring?: keyof typeof PANEL_RING;
}) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={`${PANEL_BASE} ${PANEL_RING[ring]} ${className}`}>
      {children}
    </section>
  );
}

// Where the bubble opens on a laptop. On a phone it is a bar fixed above the bottom edge, so it never
// leaves the screen or causes sideways scrolling (spec 3.2: 390 px wide).
const ALIGN = { start: "sm:left-0", end: "sm:right-0" } as const;
const PHONE = "max-sm:fixed max-sm:inset-x-4 max-sm:bottom-6 max-sm:w-auto";

/**
 * A quiet "i" icon that keeps an explanation available without a line of text. Screen readers read the
 * text through aria-label; hover or focus (also a tap on a phone) shows it.
 */
export function InfoTip({ text, align = "start" }: { text: string; align?: keyof typeof ALIGN }) {
  return (
    <span className="group/tip relative inline-flex align-middle">
      <span
        role="img"
        aria-label={text}
        tabIndex={0}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full text-muted hover:text-blue focus-visible:text-blue"
      >
        <Icon icon={icons.info} size={15} />
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none z-30 hidden rounded-xl bg-navy px-3 py-2 text-left font-sans text-xs font-normal normal-case leading-5 tracking-normal text-white shadow-lg group-focus-within/tip:block group-hover/tip:block sm:absolute sm:top-full sm:mt-2 sm:w-64 ${ALIGN[align]} ${PHONE}`}
      >
        {text}
      </span>
    </span>
  );
}

/** Page title with an optional info icon; the icon stays outside the heading so the heading name stays short. */
export function PageHeader({ title, tip, children }: { title: string; tip?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-navy">{title}</h1>
        {tip ? <InfoTip text={tip} /> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-3">{children}</div> : null}
    </header>
  );
}

/** Section heading inside or above panels, with an optional count and info icon. */
export function SectionTitle({ id, title, tip, count, countLabel, as: Tag = "h2" }: {
  id?: string;
  title: string;
  tip?: string;
  count?: number;
  /** Read by screen readers instead of the bare number. */
  countLabel?: string;
  as?: "h2" | "h3";
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tag id={id} className={`font-display font-semibold text-navy ${Tag === "h2" ? "text-xl" : "text-lg"}`}>
        {title}
        {count != null ? (
          <>
            <span aria-hidden="true" className="ml-2 inline-flex min-w-7 items-center justify-center rounded-full bg-card px-2 py-0.5 align-middle font-sans text-sm font-medium text-muted ring-1 ring-line">
              {count}
            </span>
            {countLabel ? <span className="sr-only">{`, ${countLabel}`}</span> : null}
          </>
        ) : null}
      </Tag>
      {tip ? <InfoTip text={tip} /> : null}
    </div>
  );
}

const STAT_SIZE = {
  big: "font-display text-3xl font-semibold leading-none",
  normal: "font-display text-2xl font-semibold leading-tight",
  medium: "font-display text-lg font-semibold leading-snug",
  text: "text-sm font-semibold leading-snug",
} as const;

/** A big number with a small label under it. Use inside a <dl>. The label comes first for screen readers. */
export function Stat({ label, value, size = "normal", tone = "text-navy", className = "" }: {
  label: ReactNode;
  value: ReactNode;
  size?: keyof typeof STAT_SIZE;
  tone?: string;
  className?: string;
}) {
  return (
    // column-reverse shows the number first; justify-end keeps it at the top when tiles in a row differ in height.
    <div className={`flex min-w-0 flex-col-reverse justify-end gap-1.5 ${className}`}>
      <dt className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium text-muted">{label}</dt>
      <dd className={`${STAT_SIZE[size]} ${tone}`}>{value}</dd>
    </div>
  );
}
