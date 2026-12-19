// Small shared UI pieces. Color always comes with text (spec 3.2).
import { Icon, icons } from "@/components/ui/icons";
import type { ReactNode } from "react";
import { t } from "@/content/en";

type Tone = "ok" | "warn" | "bad" | "info" | "off";

const TONES: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
  off: "bg-off-soft text-off",
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-card p-5 shadow-sm ${className}`}>{children}</section>;
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      <h1 className="font-display text-2xl font-semibold text-navy">{title}</h1>
      {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
    </header>
  );
}

const STATUS_TONE: Record<string, Tone> = { verified: "ok", last_cycle: "info", unverified: "warn", not_confirmed: "off" };
const STATUS_ICON = { verified: icons.verified, last_cycle: icons.lastCycle, unverified: icons.warning, not_confirmed: icons.unknown };

/**
 * The small source label on every fact (spec F4). A click opens the official page.
 * Inside a card that is itself a link, pass linked={false}: a link cannot contain another link.
 */
export function SourceLabel({ source, linked = true }: { source?: { url: string; status: string; checked_on: string; academic_year: string | null } | null; linked?: boolean }) {
  if (!source) return <Badge tone="off"><Icon icon={icons.unknown} size={13} className="mr-1" />{t.status.not_confirmed}</Badge>;
  const label = t.status[source.status as keyof typeof t.status] ?? source.status;
  const title = `Checked ${source.checked_on}${source.academic_year ? `, ${source.academic_year}` : ""}`;
  const badge = (
    <Badge tone={STATUS_TONE[source.status] ?? "off"}>
      <Icon icon={STATUS_ICON[source.status as keyof typeof STATUS_ICON] ?? icons.unknown} size={13} className="mr-1" />{label}
      {linked ? <Icon icon={icons.external} size={12} className="ml-0.5 opacity-70" /> : null}
    </Badge>
  );
  // A verified fact gets a quiet "Source" link; only facts that need attention get a colored badge.
  if (source.status === "verified") {
    const quiet = (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted" title={`${label}. ${title}`}>
        <Icon icon={icons.verified} size={12} className="text-ok" />
        {t.sourceWord}
        {linked ? <Icon icon={icons.external} size={11} className="opacity-60" /> : null}
      </span>
    );
    if (!linked) return quiet;
    return <a href={source.url} target="_blank" rel="noopener noreferrer" aria-label={`${label} source: ${title}`} className="inline-flex hover:text-blue">{quiet}</a>;
  }
  if (!linked) return <span className="inline-flex" title={title}>{badge}</span>;
  return (
    <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex" title={title}>
      {badge}
    </a>
  );
}

export const LEVEL_TONE: Record<string, Tone> = { ambitious: "bad", target: "warn", more_accessible: "ok" };
export const AWARD_TONE: Record<string, Tone> = { eligible: "ok", possibly_eligible: "warn", not_eligible: "bad", closed: "off" };
