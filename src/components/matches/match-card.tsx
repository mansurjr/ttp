// One card in the Matches list (spec F5): score, level, reasons, one warning, Where You Stand, Cost X-Ray, deadline.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { Badge, Card, LEVEL_TONE } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import type { StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { DeadlineLine } from "./deadline-line";
import { pickProgram, reasonsFor, warningFor, whereYouStand, type CardWarning, type Reason } from "./derive";
import { MiniXray } from "./mini-xray";
import { WhereYouStand } from "./where-you-stand";

const CONFIDENCE_TONE = { high: "ok", medium: "info", low: "warn" } as const;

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
      <h3 className="text-lg font-semibold leading-snug text-navy">{u.name}</h3>
      <p className="text-sm text-muted">{u.city ? `${u.city}, ${u.country}` : u.country}</p>
      <p className="mt-1 text-sm text-ink">
        <span className="text-muted">{m.card.program}: </span>
        {program ? program.name : m.card.programNotConfirmed}
      </p>
    </div>
  );
}

/** The match score always comes with the "not a chance" text (spec F5). */
export function ScoreBlock({ card }: { card: UniversityCard }) {
  return (
    <div className="shrink-0 sm:text-right">
      <p className="text-xs text-muted">{m.card.matchScore}</p>
      <p className="text-3xl font-semibold leading-none text-navy">
        {card.match.shown}
        <span className="ml-1 text-sm font-normal text-muted">/ 100</span>
      </p>
    </div>
  );
}

export function LevelBadges({ card }: { card: UniversityCard }) {
  return (
    <>
      <Badge tone={LEVEL_TONE[card.level.level]}>{t.levels[card.level.level]}</Badge>
      {card.level.lowData ? <Badge tone="off">{m.card.lowData}</Badge> : null}
      <Badge tone={CONFIDENCE_TONE[card.confidence]}>{t.confidence[card.confidence]}</Badge>
    </>
  );
}

export function MatchCard({ record, card, student, rateDates }: { record: UniversityRecord; card: UniversityCard; student: StudentInput; rateDates: Record<string, string> }) {
  const stand = whereYouStand(student.tests, record, card);
  const reasons = reasonsFor(card, stand, pickProgram(student, record.programs));
  const warning = warningFor(card, (code) => code in t.warnings);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <CardHeader record={record} student={student} />
        <ScoreBlock card={card} />
      </div>
      <p className="-mt-2 text-xs text-muted">{t.fitNotChance}</p>

      <div className="flex flex-wrap items-center gap-2">
        <LevelBadges card={card} />
        <Badge tone="info">
          {m.card.moneyScore}: {card.money.score}
        </Badge>
        {card.money.provisional ? <Badge tone="warn">{m.card.provisional}</Badge> : null}
      </div>

      {reasons.length ? (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-navy">{m.card.reasons}</h4>
          <ul className="mt-2 space-y-1 text-sm text-ink">
            {reasons.map((r) => (
              <li key={r.code} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue" aria-hidden="true" />
                {reasonText(r)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {warning ? (
        <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
          <span className="font-semibold">{m.card.warning}: </span>
          {warningText(warning)}
        </p>
      ) : null}

      <WhereYouStand stand={stand} />
      <MiniXray xray={card.xray} record={record} rateDates={rateDates} />
      <DeadlineLine next={card.nextDeadline} record={record} />

      <Link href={`/universities/${record.university.slug}`} className="mt-auto text-sm font-medium text-blue hover:underline">
        {m.card.details} <Icon icon={icons.next} size={14} />
      </Link>
    </Card>
  );
}
