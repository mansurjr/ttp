// One pathway card (spec 2.4 screen): action, Now → Target, what it opens, money effect, deadline, one source.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { BUTTON, InfoTip, Panel, Stat, TILE } from "@/components/ui/surface";
import { AWARD_TONE, Badge, SourceLabel } from "@/components/ui/ui";
import { t } from "@/content/en";
import { nm } from "@/content/next-move";
import { date, deadlineTime } from "@/lib/format";
import type { SourceRow } from "@/logic/evaluate";
import type { Change, OpenedProgram, OpportunityPath, PathDeadline } from "@/logic/opportunities";
import { actionText, confirmedText, fundingText, nothingText, nowTarget, type PathContext } from "./describe";
import { GROUP_TONE } from "./tones";

type Sources = Record<string, SourceRow>;
const source = (sources: Sources, id: string | null | undefined) => (id ? sources[id] ?? null : null);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <dt className="text-xs font-medium text-muted sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}

function DeadlineText({ deadline, lastCycle }: { deadline: PathDeadline | null; lastCycle: PathDeadline | null }) {
  if (deadline) {
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{date(deadline.date)}</span>
        {/* A time only when it was officially published (spec 4.5). */}
        {deadline.time ? <span className="text-muted">{deadlineTime(deadline.time, deadline.timezone)}</span> : <InfoTip text={nm.checkTime} />}
        <span className="text-muted">{nm.daysLeft(deadline.daysLeft)}</span>
      </span>
    );
  }
  if (lastCycle) {
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{date(lastCycle.date)}</span>
        <Badge tone="info">{t.status.last_cycle}</Badge>
        <InfoTip text={nm.lastCycle} />
      </span>
    );
  }
  return <Badge tone="off">{nm.deadlineNotConfirmed}</Badge>;
}

/** One source per university: the rule that opened it first, then its funding, then its deadline. */
function mainSourceId(program: OpenedProgram): string | null {
  return (
    program.confirmed.find((f) => f.sourceId)?.sourceId ??
    program.funding.find((f) => f.sourceId)?.sourceId ??
    program.deadline?.sourceId ??
    program.lastCycle?.sourceId ??
    null
  );
}

function OpenedDetails({ program, change, sources }: { program: OpenedProgram; change: Change; sources: Sources }) {
  const main = source(sources, mainSourceId(program));

  return (
    <article className={`${TILE} space-y-4 text-sm`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold text-navy">{program.name}</h4>
          <p className="text-muted">{[program.programName, program.country].filter(Boolean).join(" · ")}</p>
        </div>
        {main ? <SourceLabel source={main} prominent /> : null}
      </header>
      <dl className="space-y-3">
        <Row label={nm.moneyEffect}>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge tone={GROUP_TONE[program.group]}>{nm.groupName(program.group)}: {nm.groups[program.group].label}</Badge>
            <InfoTip text={nm.groups[program.group].help} />
            {program.tuitionWaived && program.group === 4 ? <Badge tone="info">{nm.tuitionWaivedOtherCosts}</Badge> : null}
          </span>
          {program.decidedByUniversity ? <p className="mt-1 text-ink">{nm.decidedByUniversity}</p> : null}
        </Row>
        <Row label={nm.newFunding}>
          {program.funding.length ? (
            <ul className="space-y-1.5">
              {program.funding.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-muted">{fundingText(f)}</span>
                  <Badge tone={AWARD_TONE[f.eligibility] ?? "off"}>{t.award[f.eligibility]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted">{nm.noNewFunding}</span>
          )}
        </Row>
        <Row label={nm.deadline}>
          <DeadlineText deadline={program.deadline} lastCycle={program.lastCycle} />
        </Row>
        <Row label={nm.confirmed}>
          {program.confirmed.length ? program.confirmed.map((f) => confirmedText(f, change)).join("; ") : <span className="text-muted">{nm.nothingConfirmed}</span>}
        </Row>
        {program.notConfirmed.length ? (
          <Row label={nm.notConfirmed}>
            {program.notConfirmed.map((n) => nm.notConfirmedFact(n.code, n.detail)).join(", ")}
          </Row>
        ) : null}
      </dl>
    </article>
  );
}

/** "1480 → 1505". Long values (countries, majors) are shown smaller. */
function MoveValue({ change, ctx }: { change: Change; ctx: PathContext }) {
  const move = nowTarget(change, ctx);
  return (
    <span className="flex flex-wrap items-center gap-x-1.5">
      <span className="text-muted">{move.now}</span>
      <Icon icon={icons.next} size={change.kind === "country" || change.kind === "major" ? 14 : 18} className="text-muted" />
      <span>{move.target}</span>
    </span>
  );
}

export function PathCard({ path, best = false, sources, ctx }: { path: OpportunityPath; best?: boolean; sources: Sources; ctx: PathContext }) {
  const { change, opened, tooLate } = path;
  const longMove = change.kind === "country" || change.kind === "major";

  return (
    <Panel ring={best ? "strong" : "quiet"} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          {best ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-3 py-1 text-xs font-semibold text-info">
              <Icon icon={icons.nextMove} size={14} />
              {nm.best}
            </span>
          ) : null}
          <h3 className="font-display text-lg font-semibold text-navy">{actionText(change)}</h3>
        </div>
        <Badge tone="off">{nm.effort[path.effort] ?? nm.effort[3]}</Badge>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2">
        <Stat className={TILE} label={nowTarget(change, ctx).label} value={<MoveValue change={change} ctx={ctx} />} size={longMove ? "text" : "normal"} />
        <Stat className={TILE} label={nm.newPrograms} value={`+${opened.length}`} tone={opened.length ? "text-ok" : "text-navy"} />
      </dl>

      {opened.length ? <div className="space-y-3">{opened.map((o) => <OpenedDetails key={o.slug} program={o} change={change} sources={sources} />)}</div> : null}

      {tooLate.length ? (
        <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn" role="note">
          <p className="font-semibold">{nm.tooLate}</p>
          {tooLate.map((o) => <p key={o.slug}>{nm.tooLateDetail(o.name, o.deadline?.daysLeft ?? 0)}</p>)}
        </div>
      ) : null}

      {path.opensNothing ? <p className="text-sm text-muted">{nothingText(change)}</p> : null}

      {path.blockedByCountry.length || path.newNotYet.length ? (
        <ul className="space-y-1 text-sm text-muted">
          {path.blockedByCountry.map((w) => <li key={`c-${w.slug}`}>{nm.blockedByCountry(w.name, w.country)}</li>)}
          {path.newNotYet.map((w) => <li key={`n-${w.slug}`}>{nm.newNotYet(w.name, w.blockers[0] ? nm.blockerReason(w.blockers[0]) : t.status.not_confirmed)}</li>)}
        </ul>
      ) : null}

      {/* Only when something opened: a row with just an info icon says nothing. */}
      {opened.length ? (
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-1">
          <Link href={`/universities/${opened[0].slug}`} title={nm.chooseHelp} className={BUTTON.primary}>
            {nm.choose} <Icon icon={icons.next} size={14} />
          </Link>
          {/* No promises (spec 1.6 rule 3): the note stays one tap away. */}
          <InfoTip text={`${nm.chooseHelp} ${nm.noPromise}`} align="end" />
        </div>
      ) : null}
    </Panel>
  );
}
