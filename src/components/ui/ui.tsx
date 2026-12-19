// Small shared UI pieces. Color always comes with text (spec 3.2).
import { Icon, icons } from "@/components/ui/icons";
import type { ReactNode } from "react";
import { t } from "@/content/en";

type Tone = "ok" | "warn" | "bad" | "info" | "off";

const TONES: Record<Tone, { text: string; dot: string }> = {
  ok: { text: "text-ok", dot: "bg-ok" },
  warn: { text: "text-warn", dot: "bg-warn" },
  bad: { text: "text-bad", dot: "bg-bad" },
  info: { text: "text-info", dot: "bg-info" },
  off: { text: "text-off", dot: "bg-off" },
};

/** A quiet status label: a small colored dot and colored text, no pill (color always comes with text). */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${TONES[tone].text}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONES[tone].dot}`} />
      {children}
    </span>
  );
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

const STATUS_TEXT: Record<string, string> = { verified: "text-ok", last_cycle: "text-info", unverified: "text-warn", not_confirmed: "text-off" };
const STATUS_ICON = { verified: icons.verified, last_cycle: icons.lastCycle, unverified: icons.warning, not_confirmed: icons.unknown };

/**
 * The source link of a university (spec F4). To keep screens calm, facts do not each carry a label:
 * a screen shows one source link per university (prominent) and the full list on the university page.
 * Inside a card that is itself a link, pass linked={false}: a link cannot contain another link.
 */
export function SourceLabel({ source, linked = true, prominent = false }: {
  source?: { url: string; status: string; checked_on: string; academic_year: string | null } | null;
  linked?: boolean;
  prominent?: boolean;
}) {
  if (!prominent) return null;
  if (!source) return <span className="text-xs text-muted">{t.status.not_confirmed}</span>;
  const status = t.status[source.status as keyof typeof t.status] ?? source.status;
  const title = `${status}. Checked ${source.checked_on}${source.academic_year ? `, ${source.academic_year}` : ""}`;
  const content = (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-muted" title={title}>
      <Icon icon={STATUS_ICON[source.status as keyof typeof STATUS_ICON] ?? icons.unknown} size={13} className={STATUS_TEXT[source.status] ?? "text-off"} />
      {t.sourceWord}: {status.toLowerCase()}
      {linked ? <Icon icon={icons.external} size={11} className="opacity-60" /> : null}
    </span>
  );
  if (!linked) return content;
  return <a href={source.url} target="_blank" rel="noopener noreferrer" aria-label={`${t.sourceWord}: ${title}`} className="inline-flex hover:text-blue">{content}</a>;
}

export const LEVEL_TONE: Record<string, Tone> = { ambitious: "bad", target: "warn", more_accessible: "ok" };
export const AWARD_TONE: Record<string, Tone> = { eligible: "ok", possibly_eligible: "warn", not_eligible: "bad", closed: "off" };
