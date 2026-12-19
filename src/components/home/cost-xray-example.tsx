// One real Cost X-Ray on the landing page (spec F1, F6). The numbers come from src/logic, never from this file.
import { landingText } from "@/content/home";
import { t } from "@/content/en";
import { AWARD_TONE, Badge, Card, SourceLabel } from "@/components/ui/ui";
import { date, money, moneyRange } from "@/lib/format";
import type { GapIfFunded, UniversityRecord } from "@/logic/evaluate";
import { loadLandingExample } from "@/services/home";

const text = landingText.example;

function source(record: UniversityRecord, id: string | null) {
  return id ? record.sources[id] ?? null : null;
}

function FundedValue({ gap }: { gap: GapIfFunded }) {
  if (!gap) return <span className="text-muted">{t.xray.notConfirmed}</span>;
  if ("decidedByUniversity" in gap) return <span className="text-base font-medium text-ink">{gap.certainty === "policy" ? t.xray.decidesPolicy : t.xray.decidesOffer}</span>;
  return <>{moneyRange(gap)}</>;
}

export async function CostXrayExample() {
  const example = await loadLandingExample();
  if (!example) {
    return (
      <Card>
        <h2 className="text-lg font-semibold text-navy">{text.title}</h2>
        <p className="mt-2 text-sm text-muted" role="status">{text.unavailable}</p>
      </Card>
    );
  }

  const { record, card, lines, rateDates, student } = example;
  const xray = card.xray;
  const atLeast = xray.costsComplete ? "" : `${t.xray.atLeast} `;

  const tuitionSourceId = record.costs.find((c) => c.category === "tuition")?.source_id ?? null;
  const family = card.fundingBlocks.find((b) => b.id === "family");
  const budgetCents = family?.amount.kind === "fixed" ? family.amount.cents : null;
  const awards = card.awards.filter((a) => card.fundingBlocks.some((b) => b.id === a.id && b.status === "potential"));
  const currencies = [...new Set(record.costs.map((c) => c.currency).filter((c) => c !== "USD" && rateDates[c]))];
  const sat = student.tests.sat != null ? String(student.tests.sat) : t.status.not_confirmed;
  const ielts = student.tests.ielts != null ? String(student.tests.ielts) : t.status.not_confirmed;

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue">{text.title}</p>
          <h2 className="mt-1 text-lg font-semibold text-navy">{record.university.name}</h2>
          <p className="text-sm text-muted">{[record.university.city, record.university.country].filter(Boolean).join(", ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="info">{text.badge}</Badge>
          <Badge tone="off">{text.student}</Badge>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <p className="text-sm text-muted">{text.intro(sat, ielts, budgetCents != null ? money(budgetCents) : t.status.not_confirmed)}</p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-bad-soft p-4">
            <p className="text-sm font-medium text-bad">{t.xray.gapToday}</p>
            <p className="mt-1 text-2xl font-semibold text-ink">
              {xray.gapToday ? `${atLeast}${moneyRange(xray.gapToday)}` : <span className="text-muted">{t.xray.notConfirmed}</span>}
            </p>
            <p className="mt-1 text-xs text-muted">{t.xray.gapTodayHelp}</p>
            <div className="mt-2"><SourceLabel source={source(record, tuitionSourceId)} /></div>
          </div>
          <div className="rounded-lg bg-warn-soft p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-warn">{t.xray.gapIfFunded}</p>
              <Badge tone="warn">{t.xray.notAwarded}</Badge>
            </div>
            <p className="mt-1 text-2xl font-semibold text-ink">
              {xray.gapIfFunded && !("decidedByUniversity" in xray.gapIfFunded) ? atLeast : ""}
              <FundedValue gap={xray.gapIfFunded} />
            </p>
            <p className="mt-1 text-xs text-muted">{t.xray.gapIfFundedHelp}</p>
            <div className="mt-2"><SourceLabel source={source(record, awards[0]?.sourceId ?? null)} /></div>
          </div>
        </div>
        {xray.tuitionWaived ? <p className="text-sm text-muted">{t.xray.tuitionWaived}</p> : null}

        <div>
          <h3 className="text-sm font-semibold text-navy">{text.lines}</h3>
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
            {lines.map(({ row, line }) => (
              <li key={row.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{landingText.costLabels[line.kind] ?? row.category}</p>
                  {row.note ? <p className="text-xs text-muted">{row.note}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="text-sm text-ink">{moneyRange(line)} {text.perYear}</span>
                  <SourceLabel source={source(record, row.source_id)} />
                </div>
              </li>
            ))}
            <li className="flex flex-col gap-1 bg-page px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-ink">{text.yearlyCost}</p>
              <span className="text-sm font-semibold text-ink">{xray.yearlyCost ? `${atLeast}${moneyRange(xray.yearlyCost)}` : t.xray.notConfirmed}</span>
            </li>
            <li className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-ink">{text.budget}</p>
              <span className="text-sm text-info">{budgetCents != null ? `${money(budgetCents)} ${text.perYear}` : t.xray.notConfirmed}</span>
            </li>
          </ul>
        </div>

        {awards.length ? (
          <ul className="space-y-2">
            {awards.map((award) => (
              <li key={award.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">{text.award}:</span>
                <span className="font-medium text-ink">{award.name}</span>
                <Badge tone={AWARD_TONE[award.check.result] ?? "off"}>{t.award[award.check.result]}</Badge>
                <SourceLabel source={source(record, award.sourceId)} />
              </li>
            ))}
          </ul>
        ) : null}

        <div className="space-y-1 text-xs text-muted">
          {currencies.map((c) => <p key={c}>{text.rate(c, date(rateDates[c]))}</p>)}
          <p>{text.openFull}</p>
        </div>
      </div>
    </Card>
  );
}

export function CostXraySkeleton() {
  return (
    <Card>
      <div className="space-y-3" aria-hidden="true">
        <div className="h-4 w-24 animate-pulse rounded bg-line" />
        <div className="h-6 w-2/3 animate-pulse rounded bg-line" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-28 animate-pulse rounded-lg bg-page" />
          <div className="h-28 animate-pulse rounded-lg bg-page" />
        </div>
        <div className="h-40 animate-pulse rounded-lg bg-page" />
      </div>
    </Card>
  );
}
