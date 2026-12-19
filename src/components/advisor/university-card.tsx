// A university card under an advisor answer (spec 6.2 "key safety idea"): drawn by the app from the database
// for an ID the AI returned. The AI never writes these numbers, so it cannot show a wrong price or deadline.
import Link from "next/link";
import { Icon, icons } from "@/components/ui/icons";
import { InfoTip, Stat, TILE } from "@/components/ui/surface";
import { Badge, LEVEL_TONE } from "@/components/ui/ui";
import { advisorText as a } from "@/content/advisor";
import { t } from "@/content/en";
import { date, moneyRange } from "@/lib/format";
import type { AdvisorCardView } from "./types";

/** "Not confirmed", never $0 (spec 1.6 rule 2); "at least" when some costs are not published (spec F6). */
function gapText(card: AdvisorCardView): { text: string; sentence: boolean } {
  const gap = card.gapToday;
  if (!gap) return { text: card.tuitionWaived ? a.card.tuitionWaived : a.card.notConfirmed, sentence: true };
  if (!card.costsComplete && gap.high === 0) return { text: a.card.zeroKnown, sentence: true };
  return { text: card.costsComplete ? moneyRange(gap) : `${a.card.atLeast} ${moneyRange(gap)}`, sentence: false };
}

export function AdvisorUniversityCard({ card }: { card: AdvisorCardView }) {
  const gap = gapText(card);
  const gapTone = !card.gapToday ? "text-muted" : card.gapToday.high > 0 ? "text-bad" : "text-ok";
  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-line/70 animate-pop-in">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-display text-base font-semibold leading-snug text-navy">{card.name}</h4>
          <p className="mt-0.5 text-sm text-muted">{card.city ? `${card.city}, ${card.country}` : card.country}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <p className="font-display text-3xl font-semibold leading-none text-navy">
            {card.matchScore}
            <span className="ml-0.5 font-sans text-xs font-normal text-muted">/100</span>
          </p>
          <p className="flex items-center gap-1 text-xs font-medium text-muted">
            {a.card.matchScore}
            <InfoTip text={a.card.fitNotChance} align="end" />
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <Badge tone={LEVEL_TONE[card.level]}>{t.levels[card.level]}</Badge>
        {card.list !== "match" ? <Badge tone="off">{t.lists[card.list]}</Badge> : null}
      </div>

      <dl className={`${TILE} grid gap-4 sm:grid-cols-2`}>
        <Stat
          label={<>{a.card.gapToday} <InfoTip text={a.card.gapTodayTip} /></>}
          value={gap.text}
          size={gap.sentence ? "text" : "medium"}
          tone={gapTone}
        />
        <Stat
          label={a.card.nextDeadline}
          value={card.nextDeadline ? date(card.nextDeadline.date) : a.card.notConfirmed}
          size={card.nextDeadline ? "medium" : "text"}
          tone={card.nextDeadline ? "text-navy" : "text-muted"}
        />
      </dl>
      {card.nextDeadline ? (
        <p className="-mt-2 flex items-center gap-1.5 text-xs font-medium text-muted">
          <Icon icon={icons.calendar} size={13} />
          {a.card.daysLeft(card.nextDeadline.daysLeft)}
          <InfoTip text={a.card.checkTime} />
        </p>
      ) : null}

      <Link href={`/universities/${card.slug}`} className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-blue hover:underline">
        {a.card.details} <Icon icon={icons.next} size={14} />
      </Link>
    </article>
  );
}
