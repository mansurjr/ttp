// Small shared UI pieces. Color always comes with text (spec 3.2).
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
const STATUS_MARK: Record<string, string> = { verified: "✅", last_cycle: "🕒", unverified: "⚠️", not_confirmed: "❔" };

/** The small source label on every fact (spec F4). A click opens the official page. */
export function SourceLabel({ source }: { source?: { url: string; status: string; checked_on: string; academic_year: string | null } | null }) {
  if (!source) return <Badge tone="off">❔ {t.status.not_confirmed}</Badge>;
  const label = t.status[source.status as keyof typeof t.status] ?? source.status;
  return (
    <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex" title={`Checked ${source.checked_on}${source.academic_year ? `, ${source.academic_year}` : ""}`}>
      <Badge tone={STATUS_TONE[source.status] ?? "off"}>
        {STATUS_MARK[source.status]} {label} ↗
      </Badge>
    </a>
  );
}

export const LEVEL_TONE: Record<string, Tone> = { ambitious: "bad", target: "warn", more_accessible: "ok" };
export const AWARD_TONE: Record<string, Tone> = { eligible: "ok", possibly_eligible: "warn", not_eligible: "bad", closed: "off" };
