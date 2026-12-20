// One card in the Matches list (spec F5): score, level, reasons, one warning, Where You Stand, Cost X-Ray, deadline.
// One status badge only (the level); data confidence lives in the score's info icon and in the score's tone.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { BUTTON, InfoTip, Panel } from "@/components/ui/surface";
import { Badge, LEVEL_TONE } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import { majorName } from "@/ai/profile";
import type { StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { DeadlineLine } from "./deadline-line";
import { pickProgram, reasonsFor, warningFor, whereYouStand, type CardWarning, type Reason } from "./derive";
import { MiniXray } from "./mini-xray";
import { WhereYouStand } from "./where-you-stand";

function reasonText(r: Reason): string {
  switch (r.code) {
    case "deadline_open":
      return m.reasons.deadline_open(r.days);
    case "same_major":
    case "related_major":
      return m.reasons[r.code](r.program);
    default:
      return m.reasons[r.code];
  }
}

function warningText(w: CardWarning): string {
  if (w.kind === "logic") return t.warnings[w.code];
  if (w.kind === "deadline_soon") return m.derivedWarnings.deadline_soon(w.days);
  return m.derivedWarnings.costs_incomplete;
}

/** Name, place and program. Shared by every list so the cards look the same. */
export function CardHeader({ record, student }: { record: UniversityRecord; student: StudentInput }) {
  const u = record.university;
  const { program } = pickProgram(student, record.programs);
  return (
    <div className="min-w-0">
      <h3 className="font-display text-lg font-semibold leading-snug text-navy">{u.name}</h3>
      <p className="mt-0.5 text-sm text-muted">{u.city ? `${u.city}, ${u.country}` : u.country}</p>
      <p className="mt-2 flex items-start gap-1.5 text-sm text-ink">
        <Icon icon={icons.fit} size={15} className="mt-0.5 text-muted" />
        <span>{program ? program.name : m.card.programNotConfirmed}</span>
      </p>
    </div>
  );
}

/**
 * The match score keeps its "fit, not chance" meaning in the info icon (spec F5, 1.6 rule 3). The data confidence
 * is added to the same icon, and a low-confidence score is shown lighter, so low and high never look the same.
 */
export function ScoreBlock({ card }: { card: UniversityCard }) {
  const low = card.confidence === "low";
  return (
    <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
      <p className={`font-display text-4xl font-semibold leading-none ${low ? "text-navy/60" : "text-navy"}`}>
        {card.match.shown}
        <span className="ml-1 font-sans text-sm font-normal text-muted">/100</span>
      </p>
      <p className="flex items-center gap-1 text-xs font-medium text-muted">
        {m.card.matchScore}
        <InfoTip text={`${t.fitNotChance} ${t.confidence[card.confidence]}.`} align="end" />
      </p>
    </div>
  );
}

/** The one status badge of a card: Ambitious, Target or More Accessible. */
export function LevelBadge({ card }: { card: UniversityCard }) {
  return <Badge tone={LEVEL_TONE[card.level.level]}>{t.levels[card.level.level]}</Badge>;
}

export function DetailsLink({ slug }: { slug: string }) {
  return (
    <Link href={`/universities/${slug}`} className={BUTTON.secondary}>
      {m.card.details} <Icon icon={icons.next} size={14} />
    </Link>
  );
}

export function MatchCard({ record, card, student }: { record: UniversityRecord; card: UniversityCard; student: StudentInput }) {
  const stand = whereYouStand(student.tests, record, card);
  const reasons = reasonsFor(card, stand, pickProgram(student, record.programs));
  const warning = warningFor(card, (code) => code in t.warnings);

  return (
    <Panel className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <CardHeader record={record} student={student} />
        <ScoreBlock card={card} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <LevelBadge card={card} />
        {card.programMatch.isAlternative ? (
          <Badge tone="warn">
            {m.card.alternativeMajor(majorName(card.programMatch.requestedMajor) ?? "your chosen subject")}
          </Badge>
        ) : null}
      </div>

      {reasons.length ? (
        <div>
          <h4 className="text-sm font-semibold text-navy">{m.card.reasons}</h4>
          <ul className="mt-2 space-y-1.5 text-sm text-ink">
            {reasons.map((r) => (
              <li key={r.code} className="flex gap-2">
                <Icon icon={icons.done} size={15} className="mt-0.5 text-ok" />
                {reasonText(r)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {warning ? (
        <p className="flex gap-2 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          <Icon icon={icons.warning} size={16} className="mt-0.5" />
          <span>
            <span className="font-semibold">{m.card.warning}: </span>
            {warningText(warning)}
          </span>
        </p>
      ) : null}

      <WhereYouStand stand={stand} />
      <MiniXray xray={card.xray} />
      <DeadlineLine next={card.nextDeadline} record={record} />

      <div className="mt-auto">
        <DetailsLink slug={record.university.slug} />
      </div>
    </Panel>
  );
}
