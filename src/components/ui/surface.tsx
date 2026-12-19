// Calm building blocks for the student screens: large white panels with a soft shadow, big numbers with a
// small label under them, pill buttons, 3D art in page headers and empty states, and no grey helper sentences.
// Colors come only from the theme tokens in globals.css (spec 3.2).
import type { ReactNode } from "react";
import { Art } from "@/components/ui/art";
import { Icon, icons } from "@/components/ui/icons";
import type { ArtName } from "@/config/art";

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
        className={`pointer-events-none invisible z-30 translate-y-1 rounded-xl bg-navy-solid px-3 py-2 text-left font-sans text-xs font-normal normal-case leading-5 tracking-normal text-white opacity-0 shadow-lg ring-1 ring-white/10 transition-[opacity,transform,visibility] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-within/tip:visible group-focus-within/tip:translate-y-0 group-focus-within/tip:opacity-100 group-hover/tip:visible group-hover/tip:translate-y-0 group-hover/tip:opacity-100 sm:absolute sm:top-full sm:mt-2 sm:w-64 ${ALIGN[align]} ${PHONE}`}
      >
        {text}
      </span>
    </span>
  );
}

/** The soft band behind a page title (also used by PageHeaderSkeleton, so the loading state has the same box). */
export const HEADER_BAND =
  "rounded-3xl bg-linear-to-br from-info-soft via-card to-blue/10 px-5 py-6 ring-1 ring-line/60 sm:px-8";

/**
 * The top of a student page: the title with its 3D art on the right, and page controls (search, filters) below.
 * No helper line and no info icon (declutter pass).
 */
export function PageHeader({ title, art, children }: {
  title: string;
  art?: ArtName;
  children?: ReactNode;
}) {
  return (
    <header className={HEADER_BAND}>
      <div className="flex items-center justify-between gap-4">
        <h1 className="min-w-0 font-display text-3xl font-semibold tracking-tight text-navy">{title}</h1>
        {art ? <Art name={art} size="header" eager className="-my-3 -mr-1" /> : null}
      </div>
      {children ? <div className="mt-4 flex flex-wrap items-center gap-3">{children}</div> : null}
    </header>
  );
}

/** An empty state with a 3D object: one short line that says what is (not) there, and an optional next step. */
export function EmptyArt({ art, title, action, bare = false, eager = false, as: Title = "p", className = "" }: {
  art: ArtName;
  title: string;
  action?: ReactNode;
  /** Inside a panel already: no panel of its own. */
  bare?: boolean;
  /** The empty state is the whole page (a not-found page): load the art at once, it is the largest image. */
  eager?: boolean;
  /** "h1" when the empty state is the whole page, so the page still has a title. */
  as?: "p" | "h1" | "h2";
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center gap-4 text-center ${bare ? "py-8" : `${PANEL} py-10`} ${className}`}>
      <Art name={art} size="lg" eager={eager} />
      <Title className="max-w-sm font-display text-lg font-semibold text-navy">{title}</Title>
      {action ? <div className="flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}

/** Section heading inside or above panels, with an optional count and a small piece of art before it. */
export function SectionTitle({ id, title, count, countLabel, art, as: Tag = "h2" }: {
  id?: string;
  title: string;
  count?: number;
  /** Read by screen readers instead of the bare number. */
  countLabel?: string;
  /** A 40 px 3D object before the title. */
  art?: ArtName;
  as?: "h2" | "h3";
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {art ? <Art name={art} size="xs" className="-my-2 mr-1" /> : null}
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
