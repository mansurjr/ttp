// A university card under an advisor answer (spec 6.2 "key safety idea"): drawn by the app from the database
// for an ID the AI returned. The AI never writes these numbers, so it cannot show a wrong price or deadline.
import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCurrency } from "@/components/ui/display-currency";
import { Icon, icons } from "@/components/ui/icons";
import { InfoTip } from "@/components/ui/surface";
import { Badge, StatusBadge } from "@/components/ui/ui";
import { UniversityLogo } from "@/components/universities/logo";
import { advisorText as a } from "@/content/advisor";
import { ut } from "@/content/universities";
import { date, deadlineTime, partialRange, type DisplayCurrency } from "@/lib/format";
import type { Range } from "@/logic/funding";
import type { AdvisorCardView, AdvisorDeadlineView } from "./types";

function roundLabel(round?: string): string | null {
  if (!round) return null;
  return ut.rounds[round] ?? round.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());
}

/** "Not confirmed", never $0 (spec 1.6 rule 2); "at least" when some costs are not published (spec F6). */
function rangeText(range: Range | null | undefined, card: AdvisorCardView, currency: DisplayCurrency) {
  if (!range) return { text: card.tuitionWaived ? a.card.tuitionWaived : a.card.notConfirmed, sentence: true };
  return partialRange(range, card.costsComplete, false, currency);
}

function fundedGapText(card: AdvisorCardView, currency: DisplayCurrency): { text: string; sentence: boolean; tone: string } {
  const g = card.gapIfFunded;
  if (!g) return { text: a.card.notConfirmed, sentence: true, tone: "text-muted" };
  if ("decidedByUniversity" in g) {
    return {
      text: g.certainty === "policy" ? a.card.decidesPolicy : a.card.decidesOffer,
      sentence: true,
      tone: "text-warn",
    };
  }
  const shown = rangeText(g, card, currency);
  return { ...shown, tone: g.high > 0 ? "text-bad" : "text-ok" };
}

function DeadlineBlock({ label, deadline }: { label: string; deadline: AdvisorDeadlineView | null }) {
  const round = roundLabel(deadline?.round);
  const time = deadline?.time ? deadlineTime(deadline.time, deadline.timezone ?? null) : null;
  return (
    <div className="min-w-0 space-y-1">
      <dt className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
        <Icon icon={icons.calendar} size={15} />
        {round ? `${label} · ${round}` : label}
      </dt>
      {deadline ? (
        <dd className="space-y-0.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <time dateTime={deadline.date} className="font-display text-base font-semibold text-navy">
              {date(deadline.date)}
            </time>
            <span className="text-[13px] font-medium whitespace-nowrap text-blue-ink">
              {a.card.daysLeft(deadline.daysLeft)}
            </span>
          </div>
          <p className="text-xs text-muted">{time ?? a.card.checkTime}</p>
          {deadline.yearConfirmed === false ? <Badge tone="warn">{a.card.yearNotConfirmed}</Badge> : null}
        </dd>
      ) : (
        <dd className="text-sm text-muted">{a.card.notConfirmed}</dd>
      )}
    </div>
  );
}

function Costs({ card }: { card: AdvisorCardView }) {
  const currency = useCurrency();
  const yearly = rangeText(card.yearlyCost, card, currency);
  const gap = rangeText(card.gapToday, card, currency);
  const gapTone = !card.gapToday ? "text-muted" : card.gapToday.high > 0 ? "text-bad" : "text-ok";
  const funded = card.gapIfFunded !== undefined ? fundedGapText(card, currency) : null;

  return (
    <dl className={`grid min-w-0 content-start gap-3 rounded-xl bg-page p-3 @xs:p-4 ${card.yearlyCost !== undefined && currency.code === "USD" ? "grid-cols-2" : ""}`}>
      {card.yearlyCost !== undefined ? (
        <div>
          <dt className="text-[13px] font-medium text-muted">{a.card.yearlyCost}</dt>
          <dd className={`mt-1 ${yearly.sentence ? "text-sm text-muted" : "font-display text-lg font-semibold text-navy @xs:text-xl"}`}>
            {yearly.text}
          </dd>
        </div>
      ) : null}
      <div>
        <dt className="text-[13px] font-medium text-muted">{a.card.gapToday}</dt>
        <dd className={`mt-1 ${gap.sentence ? "text-sm" : "font-display text-lg font-semibold @xs:text-xl"} ${gapTone}`}>
          {gap.text}
        </dd>
      </div>
      {funded ? (
        <div className="col-span-full border-t border-line pt-3">
          <dt className="flex flex-wrap items-center gap-x-2 text-[13px] font-medium text-muted">
            {a.card.gapIfFunded}
            <span className="text-xs text-warn">{a.card.notAwarded}</span>
          </dt>
          <dd className={`mt-1 ${funded.sentence ? "text-sm text-ink" : `font-display text-lg font-semibold ${funded.tone}`}`}>
            {funded.text}
          </dd>
        </div>
      ) : null}
      {currency.code !== "USD" ? (
        <div className="col-span-full text-xs text-muted">
          <dt className="sr-only">{a.card.exchangeRate}</dt>
          <dd>{ut.explorer.exchange(String(currency.unitsPerUsd), currency.code, currency.rateDate ? date(currency.rateDate) : null)}</dd>
        </div>
      ) : null}
    </dl>
  );
}

function CardFooter({ card }: { card: AdvisorCardView }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const sources = card.sources ?? [];
  return (
    <footer className="border-t border-line pt-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        {sources.length > 0 ? (
          <Button
            variant="unstyled"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
            className="flex min-h-11 cursor-pointer items-center gap-1.5 text-[13px] font-medium text-muted hover:text-blue-ink"
          >
            <span className="hidden @xs:inline-flex"><Icon icon={icons.website} size={16} /></span>
            {a.card.sources} ({sources.length})
            <Icon icon={icons.expand} size={14} className={open ? "rotate-180" : ""} />
          </Button>
        ) : null}
        <Link
          href={`/universities/${card.slug}`}
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full bg-info-soft px-2.5 text-[13px] font-semibold text-blue-ink hover:underline @xs:px-3.5 lg:min-h-9"
        >
          {a.card.details}
          <span className="hidden @[17rem]:inline-flex"><Icon icon={icons.next} size={14} /></span>
        </Link>
      </div>
      {sources.length > 0 ? (
        <ul id={id} hidden={!open} className="mt-2 divide-y divide-line">
          {sources.map((src) => (
            <li key={src.url} className="flex flex-col gap-1 py-2.5 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4">
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm font-medium text-blue-ink hover:underline"
              >
                {src.label} <Icon icon={icons.external} size={14} />
              </a>
              <span className="text-xs text-muted @xl:shrink-0">
                {[src.academicYear, a.card.checkedOn(date(src.checkedOn))].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </footer>
  );
}

export function AdvisorUniversityCard({ card }: { card: AdvisorCardView }) {
  return (
    <article className="@container min-w-0 rounded-2xl border border-line bg-card shadow-xs [overflow-wrap:anywhere]">
      <div className="space-y-4 px-3.5 py-3 @xs:p-4 @xs:pb-3 @xl:p-5 @xl:pb-3">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1 @xs:gap-x-3 @md:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="row-span-2 hidden @md:block">
            {card.logo ? (
              <UniversityLogo logo={card.logo} name={card.name} />
            ) : (
              <span className="grid size-12 place-items-center rounded-xl bg-info-soft text-blue-ink">
                <Icon icon={icons.universities} size={26} />
              </span>
            )}
          </div>
          <h4 className="font-display text-base leading-snug font-semibold text-navy @xs:text-[17px] @md:text-lg">{card.name}</h4>
          <div className="text-right @md:row-span-2">
            <p className="font-display text-[28px] leading-none font-semibold text-blue-ink">
              {card.matchScore}<span className="ml-0.5 font-sans text-xs font-normal text-muted">/100</span>
            </p>
            <p className="mt-1 flex items-center justify-end gap-1 text-xs font-medium text-muted">
              {a.card.matchScore}
              <InfoTip text={a.card.fitNotChance} align="end" />
            </p>
          </div>
          <div className="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted @md:col-span-1">
            <span>{card.city ? `${card.city}, ${card.country}` : card.country}</span>
            <StatusBadge level={card.level} list={card.list} />
          </div>
        </header>

        {card.alternativeMajor ? (
          <p className="flex items-start gap-2 text-[13px] leading-5 text-warn">
            <Icon icon={icons.info} size={16} className="mt-0.5" />
            {a.card.alternativeMajor(card.alternativeMajor.requested, card.alternativeMajor.shown)}
          </p>
        ) : null}

        <div className="grid items-start gap-4 @xl:grid-cols-2 @xl:gap-6">
          <Costs card={card} />
          <dl className="grid min-w-0 content-center gap-3 divide-y divide-line self-stretch [&>div:not(:last-child)]:pb-3">
            <DeadlineBlock label={a.card.nextDeadline} deadline={card.nextDeadline} />
            {card.aidDeadline ? <DeadlineBlock label={a.card.aidDeadline} deadline={card.aidDeadline} /> : null}
          </dl>
        </div>

        <CardFooter card={card} />
      </div>
    </article>
  );
}
