// Small shared UI pieces. Color always comes with text (spec 3.2).
import type { ReactNode } from "react";
import type { UniversityCard } from "@/logic/evaluate";
import { statusFor, type Tone } from "./status";

export { LEVEL_TONE } from "./status";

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

/** The one status badge a university card keeps: the level, or the list name for Not Yet and Not a Fit. */
export function StatusBadge({ level, list }: { level: UniversityCard["level"]["level"]; list: UniversityCard["list"] }) {
  const status = statusFor(level, list);
  return <Badge tone={status.tone}>{status.text}</Badge>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-card p-5 shadow-sm ${className}`}>{children}</section>;
}

export const AWARD_TONE: Record<string, Tone> = { eligible: "ok", possibly_eligible: "warn", not_eligible: "bad", closed: "off" };
