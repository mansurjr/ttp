// One university in the Explorer list (spec F21): name, place and four facts; the chevron opens the
// details. The sources stay in the data; the list does not show them (declutter pass). Server Component.
import Link from "next/link";
import type { ReactNode } from "react";
import { ExpandableCard } from "@/components/ui/expandable";
import { UniversityLogo } from "@/components/universities/logo";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON } from "@/components/ui/surface";
import { ut } from "@/content/universities";
import { date, moneyRange } from "@/lib/format";
import { isBindingRound, type ExplorerItem } from "@/logic/explorer";
import { label, originalRange } from "../format";
import { admitStat, deadlineStat, satStat, tuitionStat, type Stat } from "./format";

const e = ut.explorer;
const d = e.details;
// A link in a tight spot is 44 px tall to tap, with padding that a negative margin cancels (layout unchanged).
// Its ring is drawn on the text inside, so it does not cross the label above or the line below.
const RING = "rounded-sm group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-blue-ink";

function StatCell({ term, stat }: { term: string; stat: Stat }) {
  // The value is big and bold, the label muted under it; in the HTML the label still comes first.
  // A note (the deadline's round) is written with the label, so it shows on a phone too. Both wrap instead of
  // being cut, because a phone never shows the hover text. justify-end keeps the value at the top of the cell.
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end gap-0.5" title={stat.title}>
      <dt className="text-sm text-muted">{term}{stat.note ? <span> · {stat.note}</span> : null}</dt>
      <dd className={`break-words tabular-nums ${stat.known ? "text-base font-semibold text-ink" : "py-0.5 text-sm text-muted"}`}>{stat.value}</dd>
    </div>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm font-medium text-muted">{term}</dt>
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

function TuitionDetail({ item, rates, rateDates }: { item: ExplorerItem; rates: Record<string, number>; rateDates: Record<string, string> }) {
  if (item.tuitionWaived) return <span>{d.waived}</span>;
  if (!item.tuition) return <NotConfirmed text={d.noTuition} />;
  const { original, usdCents } = item.tuition;
  // Another currency: the published amount first, then the converted estimate (spec F6). The rate is on hover.
  const converted = original.currency !== "USD" && usdCents ? tuitionStat(item, rates, rateDates) : null;
  const dollars = usdCents ? moneyRange(usdCents) : null;
  return (
    <>
      <span className="font-medium">{originalRange(original.amountMin, original.amountMax, original.currency)}</span>
      {original.currency !== "USD" ? (
        <span className="text-muted" title={converted?.title}>{dollars ? d.tuitionInUsd(dollars) : d.usdNotConfirmed}</span>
      ) : null}
    </>
  );
}

function DeadlineDetail({ item }: { item: ExplorerItem }) {
  const next = item.nextDeadline;
  if (!next) return <NotConfirmed text={d.noDeadline} />;
  return (
    <>
      <span className="font-medium">{date(next.date)}</span>
      <span className="text-muted">{label(ut.rounds, next.round)}</span>
      {/* Shown only when no other round is open (logic/explorer.ts), with the warning of spec 6.4 rule 6. */}
      {isBindingRound(next.round) ? <span className="text-sm text-warn">{d.bindingRound}</span> : null}
    </>
  );
}

export function ResultRow({ item, rates, rateDates }: {
  item: ExplorerItem;
  rates: Record<string, number>;
  /** The date of each saved rate, for the hover text of a converted amount (spec 4.5). */
  rateDates: Record<string, string>;
}) {
  const isChecked = item.tier === "checked";
  // "Hong Kong, Hong Kong" says the same thing twice.
  const place = item.city && item.city !== item.country ? `${item.city}, ${item.country}` : item.country;
  const website = websiteLink(item.website);

  const header = (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:gap-6">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <UniversityLogo logo={item.logo} website={item.website} name={item.name} />
        <div className="min-w-0">
          {/* The full name wraps: a phone shows no hover text. */}
          <h3 className="font-medium break-words text-navy">
            <Link href={`/universities/${item.slug}`} data-no-focus-ring className="group relative -my-2.5 block w-fit max-w-full py-2.5 outline-none hover:text-blue hover:underline">
              <span className={RING}>{item.name}</span>
            </Link>
          </h3>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-sm text-muted">
            <Icon icon={icons.location} size={14} className="shrink-0" />
            <span className="min-w-0 break-words">{place}</span>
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
                <a href={website.href} target="_blank" rel="noopener noreferrer" data-no-focus-ring className="group relative -my-3 inline-flex py-3 text-blue outline-none hover:underline">
                  <span className={`inline-flex items-center gap-1 ${RING}`}>
                    <Icon icon={icons.website} size={14} />{website.host}<Icon icon={icons.external} size={12} />
                  </span>
                </a>
              ) : <NotConfirmed />}
            </Detail>
            <Detail term={d.tuition}><TuitionDetail item={item} rates={rates} rateDates={rateDates} /></Detail>
            <Detail term={d.deadline}><DeadlineDetail item={item} /></Detail>
            <Detail term={d.satPolicy}><span>{label(ut.sat, item.satPolicy)}</span></Detail>
            {isChecked ? (
              <Detail term={d.funding}>
                {item.funding ? (
                  <>
                    <span>{d.fundingKind[item.funding.kind]}</span>
                    <span className="text-muted">{item.funding.coversLiving ? d.coversLiving : d.livingNotConfirmed}</span>
                  </>
                ) : <NotConfirmed text={d.noFunding} />}
              </Detail>
            ) : null}
          </dl>
          <div className="flex justify-end">
            <Link href={`/universities/${item.slug}`} className={`${BUTTON.primary} w-full shrink-0 sm:w-auto`}>
              {d.open}<Icon icon={icons.next} size={15} />
            </Link>
          </div>
        </div>
      </ExpandableCard>
    </li>
  );
}
