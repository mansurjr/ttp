// Where You Stand (spec F5): three small bars from published numbers only. No percentages.
import { InfoTip } from "@/components/ui/surface";
import { matchesText as m } from "@/content/matches";
import type { Stand } from "./derive";

type Tone = "ok" | "warn" | "bad" | "off";

const FILL: Record<Tone, string> = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", off: "bg-off" };
const TEXT: Record<Tone, string> = { ok: "text-ok", warn: "text-warn", bad: "text-bad", off: "text-off" };

// Filled segments out of 3, and the meaning color (spec 3.2: always with text).
const SAT: Record<Stand["sat"], [number, Tone]> = {
  above_range: [3, "ok"], above_minimum: [3, "ok"], inside_range: [2, "ok"],
  below_range: [1, "bad"], below_minimum: [1, "bad"], not_published: [0, "off"], no_score: [0, "off"],
};
const ENGLISH: Record<Stand["english"], [number, Tone]> = {
  above: [3, "ok"], meets: [2, "ok"], below: [1, "bad"], not_published: [0, "off"], no_score: [0, "off"],
};
const FUNDING: Record<Stand["funding"], [number, Tone]> = {
  policy: [3, "ok"], competitive: [2, "warn"], unclear: [1, "warn"], none: [0, "bad"],
};

function Bar({ label, value, filled, tone }: { label: string; value: string; filled: number; tone: Tone }) {
  return (
    <div className="flex items-center gap-3">
      <dt className="w-16 shrink-0 text-xs font-medium text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex w-24 shrink-0 gap-1" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < filled ? FILL[tone] : "bg-line"}`} />
          ))}
        </span>
        <span className={`text-xs font-medium ${TEXT[tone]}`}>{value}</span>
      </dd>
    </div>
  );
}

export function WhereYouStand({ stand }: { stand: Stand }) {
  const [satFill, satTone] = SAT[stand.sat];
  const [enFill, enTone] = ENGLISH[stand.english];
  const [fuFill, fuTone] = FUNDING[stand.funding];
  return (
    <div>
      <div className="flex items-center gap-1.5">
        <h4 className="text-sm font-semibold text-navy">{m.stand.title}</h4>
        <InfoTip text={m.stand.help} />
      </div>
      <dl className="mt-3 space-y-2.5">
        <Bar label={m.stand.sat} value={m.stand.satLabels[stand.sat]} filled={satFill} tone={satTone} />
        <Bar label={m.stand.english} value={m.stand.englishLabels[stand.english]} filled={enFill} tone={enTone} />
        <Bar label={m.stand.funding} value={m.stand.fundingLabels[stand.funding]} filled={fuFill} tone={fuTone} />
      </dl>
    </div>
  );
}
