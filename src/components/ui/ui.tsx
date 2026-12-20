// Small shared UI pieces. Color always comes with text (spec 3.2).
import type { ReactNode } from "react";
import type { UniversityCard } from "@/logic/evaluate";
import { Icon, icons } from "./icons";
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
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${TONES[tone].text}`}>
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

export const AWARD_TONE: Record<string, Tone> = { eligible: "ok", possibly_eligible: "warn", not_eligible: "bad", closed: "off" };

const NOTE_TONE = {
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
} as const;

/** One short note with an icon: a warning, an error or a hint under a card or a form. Color always comes with text. */
export function Note({ tone = "warn", role, className = "", children }: {
  tone?: keyof typeof NOTE_TONE;
  role?: "status" | "alert";
  className?: string;
  children: ReactNode;
}) {
  return (
    <p role={role} className={`flex gap-2 rounded-xl px-4 py-3 text-sm ${NOTE_TONE[tone]} ${className}`.trim()}>
      <Icon icon={tone === "info" ? icons.info : icons.warning} size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
