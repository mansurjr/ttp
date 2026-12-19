// Two-sentence summary for Home (spec F22). Written by code from the cards, so it is never called AI.
import { Badge, Card } from "@/components/ui/ui";
import { homeText } from "@/content/home";
import type { EvaluatedUniversity } from "@/services/student";

const text = homeText.summary;

/** The sentences, from counts only. A gap that is not confirmed is counted apart, never as $0 (spec 1.6 rule 2). */
export function summarySentences(items: EvaluatedUniversity[]): string[] {
  const matches = items.filter((i) => i.card.list === "match");
  const notYet = items.filter((i) => i.card.list === "not_yet").length;
  if (!matches.length) return [text.fit(0, items.length, notYet), text.noMatches];
  const notConfirmed = matches.filter((m) => !m.card.xray.gapToday).length;
  const withGap = matches.filter((m) => m.card.xray.gapToday && m.card.xray.gapToday.high > 0).length;
  return [text.fit(matches.length, items.length, notYet), text.gap(withGap, matches.length, notConfirmed)];
}

export function Summary({ items }: { items: EvaluatedUniversity[] }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-navy">{homeText.summary.title}</h2>
        <Badge tone="info">{text.label}</Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-ink">{summarySentences(items).join(" ")}</p>
    </Card>
  );
}
