// Top 3 matches on Home (spec F22): small cards that open the full university page.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { Badge, Card, LEVEL_TONE, SourceLabel } from "@/components/ui/ui";
import { homeText } from "@/content/home";
import { t } from "@/content/en";
import { moneyRange } from "@/lib/format";
import type { EvaluatedUniversity } from "@/services/student";

const text = homeText.top;

function MatchCard({ item }: { item: EvaluatedUniversity }) {
  const { record, card } = item;
  const gap = card.xray.gapToday;
  const tuitionSourceId = record.costs.find((c) => c.category === "tuition")?.source_id ?? null;
  const source = tuitionSourceId ? record.sources[tuitionSourceId] ?? null : null;

  return (
    <li className="flex">
      <Link
        href={`/universities/${record.university.slug}`}
        className="flex w-full flex-col rounded-xl border border-line bg-card p-4 shadow-sm transition-colors hover:border-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={LEVEL_TONE[card.level.level] ?? "off"}>{t.levels[card.level.level]}</Badge>
          {card.level.lowData ? <Badge tone="off">{text.lowData}</Badge> : null}
        </div>
        <h3 className="mt-2 text-sm font-semibold text-navy">{record.university.name}</h3>
        <p className="text-xs text-muted">{record.university.country}</p>

        <div className="mt-3">
          <p className="text-2xl font-semibold text-ink">
            {card.match.shown}
            <span className="text-sm font-normal text-muted">/100 {text.match}</span>
          </p>
          <p className="mt-1 text-xs text-muted">{t.fitNotChance}</p>
        </div>

        <div className="mt-auto pt-3">
          <p className="text-xs text-muted">{text.gapToday}</p>
          <p className={`text-sm font-semibold ${gap ? "text-bad" : "text-muted"}`}>
            {gap ? `${card.xray.costsComplete ? "" : `${text.atLeast} `}${moneyRange(gap)}` : t.xray.notConfirmed}
          </p>
          <div className="mt-2"><SourceLabel source={source} linked={false} /></div>
        </div>
      </Link>
    </li>
  );
}

export function TopMatches({ items }: { items: EvaluatedUniversity[] }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-navy">{text.title}</h2>
        <Link href="/matches" className="text-sm font-medium text-blue hover:underline">{text.seeAll} <Icon icon={icons.next} size={14} /></Link>
      </div>
      {items.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <MatchCard key={item.record.university.id} item={item} />)}
        </ul>
      ) : (
        <Card><p className="text-sm text-muted">{text.empty}</p></Card>
      )}
    </section>
  );
}
