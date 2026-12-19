// One university in the Explorer list (spec F21): name, place and four facts; the chevron opens the
// details with the source of every tuition and deadline (spec F4). Server Component.
import Link from "next/link";
import type { ReactNode } from "react";
import { ExpandableCard } from "@/components/ui/expandable";
import { Icon, icons } from "@/components/ui/icons";
import { SourceLabel } from "@/components/ui/ui";
import { ut } from "@/content/universities";
import { date, moneyRange } from "@/lib/format";
import { isBindingRound, type ExplorerItem } from "@/logic/explorer";
import type { SourceLite } from "@/services/explorer";
import { label, originalRange } from "../format";
import { admitStat, deadlineStat, initials, satStat, tuitionStat, type Stat } from "./format";

const e = ut.explorer;
const d = e.details;

function StatCell({ term, stat }: { term: string; stat: Stat }) {
  // The value is big, the label small under it; in the HTML the label still comes first.
  // A note (the deadline's round) is written with the label, so it shows on a phone too.
  return (
    <div className="flex min-w-0 flex-col-reverse gap-0.5" title={stat.title}>
      <dt className="truncate text-xs text-muted">{term}{stat.note ? <span> · {stat.note}</span> : null}</dt>
      <dd className={`truncate tabular-nums ${stat.known ? "text-base font-semibold text-ink" : "py-0.5 text-sm text-muted"}`}>{stat.value}</dd>
    </div>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs font-medium text-muted">{term}</dt>
      <dd className="flex flex-col items-start gap-1 text-sm text-ink">{children}</dd>
    </div>
  );
}

const NotConfirmed = ({ text = ut.page.notConfirmed }: { text?: string }) => <span className="text-muted">{text}</span>;

/** Only http(s) links leave the site; the host is enough to read. */
function websiteLink(website: string | null) {
  if (!website) return null;
  try {
    const url = new URL(website);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return { href: url.href, host: url.hostname.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

function TuitionDetail({ item, source, rates, rateDates }: {
  item: ExplorerItem;
  /** The source of the tuition, or of the waiver when tuition is waived. */
  source: SourceLite | null;
  rates: Record<string, number>;
  rateDates: Record<string, string>;
}) {
  if (item.tuitionWaived) {
    return (
      <>
        <span>{d.waived}</span>
        <SourceLabel source={source} prominent />
      </>
    );
  }
  if (!item.tuition) return <NotConfirmed text={d.noTuition} />;
  const { original, usdCents } = item.tuition;
  // Another currency: the published amount first, then the converted estimate (spec F6).
  const converted = original.currency !== "USD" && usdCents ? tuitionStat(item, rates, rateDates) : null;
  const dollars = usdCents ? moneyRange(usdCents) : null;
  return (
    <>
      <span className="font-medium">{originalRange(original.amountMin, original.amountMax, original.currency)}</span>
      {original.year ? <span className="text-xs text-muted">{d.tuitionYear(original.year)}</span> : null}
      {original.currency !== "USD" ? (
        <span className="text-xs text-muted" title={converted?.title}>{dollars ? d.tuitionInUsd(dollars) : d.noRate}</span>
      ) : null}
      <SourceLabel source={source} prominent />
    </>
  );
}

function DeadlineDetail({ item, source }: { item: ExplorerItem; source: SourceLite | null }) {
  const next = item.nextDeadline;
  if (!next) return <NotConfirmed text={d.noDeadline} />;
  return (
    <>
      <span className="font-medium">{date(next.date)}</span>
      <span className="text-xs text-muted">{label(ut.rounds, next.round)}. {ut.page.checkTime}</span>
      {/* Shown only when no other round is open (logic/explorer.ts), with the warning of spec 6.4 rule 6. */}
      {isBindingRound(next.round) ? <span className="text-xs text-warn">{d.bindingRound}</span> : null}
      <SourceLabel source={source} prominent />
    </>
  );
}

export function ResultRow({ item, sources, rates, rateDates }: {
  item: ExplorerItem;
  sources: Record<string, SourceLite>;
  rates: Record<string, number>;
  rateDates: Record<string, string>;
}) {
  const isChecked = item.tier === "checked";
  // "Hong Kong, Hong Kong" says the same thing twice.
  const place = item.city && item.city !== item.country ? `${item.city}, ${item.country}` : item.country;
  const website = websiteLink(item.website);
  const source = (id: string | null | undefined) => (id ? sources[id] ?? null : null);

  const header = (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:gap-6">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-page font-display text-base font-semibold text-navy ring-1 ring-line">
          {initials(item.name)}
        </span>
        <div className="min-w-0">
          <h3 className="truncate font-medium text-navy" title={item.name}>
            <Link href={`/universities/${item.slug}`} className="hover:text-blue hover:underline">{item.name}</Link>
          </h3>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted">
            <Icon icon={icons.location} size={13} />
            <span className="truncate">{place}</span>
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 xl:w-[480px] xl:shrink-0">
        <StatCell term={e.stats.admit} stat={admitStat(item)} />
        <StatCell term={e.stats.tuition} stat={tuitionStat(item, rates, rateDates)} />
        <StatCell term={e.stats.sat} stat={satStat(item)} />
        <StatCell term={e.stats.deadline} stat={deadlineStat(item)} />
      </dl>
    </div>
  );

  return (
    <li>
      <ExpandableCard
        header={header}
        toggleLabel={d.show(item.name)}
        className="rounded-2xl border border-line bg-card p-4 shadow-sm transition-shadow duration-200 hover:shadow-lg hover:shadow-navy/10 sm:p-5"
      >
        <div className="mt-4 flex flex-col gap-5 border-t border-line pt-4">
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            <Detail term={d.type}>{item.type ? e.schoolTypes[item.type] : <NotConfirmed />}</Detail>
            <Detail term={d.programs}>{item.programCount ? item.programCount.toLocaleString("en-US") : <NotConfirmed />}</Detail>
            <Detail term={d.website}>
              {website ? (
                <a href={website.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue hover:underline">
                  <Icon icon={icons.website} size={14} />{website.host}<Icon icon={icons.external} size={12} />
                </a>
              ) : <NotConfirmed />}
            </Detail>
            <Detail term={d.tuition}><TuitionDetail
              item={item}
              source={source(item.tuitionWaived ? item.tuitionWaived.sourceId : item.tuition?.original.sourceId)}
              rates={rates}
              rateDates={rateDates}
            /></Detail>
            <Detail term={d.deadline}><DeadlineDetail item={item} source={source(item.nextDeadline?.sourceId)} /></Detail>
            <Detail term={d.satPolicy}>
              <span>{label(ut.sat, item.satPolicy)}</span>
              {item.sat ? <span className="text-xs text-muted">{d.satRange(item.sat.low, item.sat.high)}</span> : null}
              {item.satMinimum != null ? <span className="text-xs text-muted">{d.satMinimum(item.satMinimum)}</span> : null}
            </Detail>
            {isChecked ? (
              <Detail term={d.funding}>
                {item.funding ? (
                  <>
                    <span>{d.fundingKind[item.funding.kind]}</span>
                    <span className="text-xs text-muted">{item.funding.coversLiving ? d.coversLiving : d.livingNotConfirmed}</span>
                  </>
                ) : <NotConfirmed text={d.noFunding} />}
              </Detail>
            ) : null}
          </dl>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">{d.admitNote}</p>
            <Link href={`/universities/${item.slug}`} className="inline-flex shrink-0 items-center justify-center gap-1.5 bg-navy px-5 py-2.5 text-sm text-white">
              {d.open}<Icon icon={icons.next} size={15} />
            </Link>
          </div>
        </div>
      </ExpandableCard>
    </li>
  );
}
