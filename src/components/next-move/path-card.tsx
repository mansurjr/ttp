// One pathway card (spec 2.4 screen): action, Now → Target, what it opens, money effect, deadline, sources.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { AWARD_TONE, Badge, Card, SourceLabel } from "@/components/ui/ui";
import { t } from "@/content/en";
import { nm, PREP_LINKS } from "@/content/next-move";
import { date } from "@/lib/format";
import type { SourceRow } from "@/logic/evaluate";
import type { Change, OpenedProgram, OpportunityPath, PathDeadline } from "@/logic/opportunities";
import { actionText, confirmedText, fundingText, isScorePath, nothingText, nowTarget, type PathContext } from "./describe";
import { GROUP_TONE } from "./tones";

type Sources = Record<string, SourceRow>;
const source = (sources: Sources, id: string | null) => (id ? sources[id] ?? null : null);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 text-ink">{children}</dd>
    </div>
  );
}

function DeadlineText({ deadline, lastCycle, sources }: { deadline: PathDeadline | null; lastCycle: PathDeadline | null; sources: Sources }) {
  if (deadline) {
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{date(deadline.date)}</span>
        <span className="text-muted">
          {deadline.time ? `${deadline.time} ${deadline.timezone ?? ""}`.trim() : nm.checkTime} · {nm.daysLeft(deadline.daysLeft)}
        </span>
        <SourceLabel source={source(sources, deadline.sourceId)} />
      </span>
    );
  }
  if (lastCycle) {
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{date(lastCycle.date)}</span>
        <Badge tone="info">{t.status.last_cycle}</Badge>
        <span className="text-muted">{nm.lastCycle}</span>
        <SourceLabel source={source(sources, lastCycle.sourceId)} />
      </span>
    );
  }
  return <Badge tone="off">{nm.deadlineNotConfirmed}</Badge>;
}

function OpenedDetails({ program, change, sources }: { program: OpenedProgram; change: Change; sources: Sources }) {
  const notes = [
    nm.groups[program.group].help,
    program.decidedByUniversity ? nm.decidedByUniversity : null,
    program.tuitionWaived && program.group === 4 ? nm.tuitionWaivedOtherCosts : null,
  ].filter(Boolean).join(" ");
  const factSources = [...new Set(program.confirmed.map((f) => f.sourceId).filter((id): id is string => !!id))];

  return (
    <article className="space-y-3 rounded-lg border border-line bg-page p-4 text-sm">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold text-ink">{program.name}</h4>
          <p className="text-muted">{[program.programName, program.country].filter(Boolean).join(" · ")}</p>
        </div>
      </header>
      <dl className="space-y-3">
        <Row label={nm.moneyEffect}>
          <Badge tone={GROUP_TONE[program.group]}>{nm.groupName(program.group)}: {nm.groups[program.group].label}</Badge>
          <p className="mt-1 text-muted">{notes}</p>
        </Row>
        <Row label={nm.newFunding}>
          {program.funding.length ? (
            <ul className="space-y-1.5">
              {program.funding.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-muted">{fundingText(f)}</span>
                  <Badge tone={AWARD_TONE[f.eligibility] ?? "off"}>{t.award[f.eligibility]}</Badge>
                  <SourceLabel source={source(sources, f.sourceId)} />
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted">{nm.noNewFunding}</span>
          )}
        </Row>
        <Row label={nm.deadline}>
          <DeadlineText deadline={program.deadline} lastCycle={program.lastCycle} sources={sources} />
        </Row>
        <Row label={nm.confirmed}>
          {program.confirmed.length ? program.confirmed.map((f) => confirmedText(f, change)).join("; ") : <span className="text-muted">{nm.nothingConfirmed}</span>}
        </Row>
        {program.notConfirmed.length ? (
          <Row label={nm.notConfirmed}>
            {program.notConfirmed.map((n) => nm.notConfirmedFact(n.code, n.detail)).join(", ")}
          </Row>
        ) : null}
        {factSources.length ? (
          <Row label={nm.sources}>
            <span className="flex flex-wrap gap-1.5">
              {factSources.map((id) => <SourceLabel key={id} source={source(sources, id)} />)}
            </span>
          </Row>
        ) : null}
      </dl>
    </article>
  );
}

export function PathCard({ path, best = false, sources, ctx }: { path: OpportunityPath; best?: boolean; sources: Sources; ctx: PathContext }) {
  const { change, opened, tooLate } = path;
  const move = nowTarget(change, ctx);
  const score = isScorePath(change);
  const names = opened.map((o) => o.name).join(", ");

  return (
    <Card className={best ? "border-blue ring-1 ring-blue" : ""}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          {best ? <Badge tone="info">{nm.best}</Badge> : null}
          <h3 className="text-base font-semibold text-navy">{actionText(change)}</h3>
        </div>
        <Badge tone="off">{nm.effort[path.effort] ?? nm.effort[3]}</Badge>
      </div>

      <dl className="mt-4 space-y-3 text-sm">
        <Row label={nm.nowTarget}>
          <span className="text-muted">{move.label}: </span>
          {move.now} <Icon icon={icons.next} size={14} className="mx-0.5" /> <strong className="text-navy">{move.target}</strong>
        </Row>
        <Row label={nm.newPrograms}>
          <span className="font-semibold">+{opened.length}</span>
          {opened.length ? <span className="text-muted"> ({names})</span> : null}
        </Row>
      </dl>

      {opened.length ? <div className="mt-4 space-y-3">{opened.map((o) => <OpenedDetails key={o.slug} program={o} change={change} sources={sources} />)}</div> : null}

      {tooLate.length ? (
        <div className="mt-4 rounded-lg bg-warn-soft p-3 text-sm text-warn" role="note">
          <p className="font-semibold">{nm.tooLate}</p>
          {tooLate.map((o) => <p key={o.slug}>{nm.tooLateDetail(o.name, o.deadline?.daysLeft ?? 0)}</p>)}
        </div>
      ) : null}

      {path.opensNothing ? <p className="mt-4 rounded-lg bg-off-soft p-3 text-sm text-ink">{nothingText(change)}</p> : null}

      {path.blockedByCountry.length || path.newNotYet.length ? (
        <ul className="mt-3 space-y-1 text-sm text-muted">
          {path.blockedByCountry.map((w) => <li key={`c-${w.slug}`}>{nm.blockedByCountry(w.name, w.country)}</li>)}
          {path.newNotYet.map((w) => <li key={`n-${w.slug}`}>{nm.newNotYet(w.name, w.blockers[0] ? nm.blockerReason(w.blockers[0]) : t.status.not_confirmed)}</li>)}
        </ul>
      ) : null}

      {opened.length || (score && tooLate.length) ? (
        <div className="mt-5 space-y-2 border-t border-line pt-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {opened.length ? (
              <Link
                href={`/universities/${opened[0].slug}`}
                className="inline-flex items-center justify-center rounded-lg bg-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                {nm.choose}
              </Link>
            ) : null}
            {score ? (
              <a
                href={PREP_LINKS[change.kind]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-lg border border-line bg-card px-4 py-2.5 text-sm font-semibold text-blue hover:bg-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
              >
                {nm.prep[change.kind]} <Icon icon={icons.external} size={13} />
              </a>
            ) : null}
          </div>
          <p className="text-xs text-muted">{opened.length ? `${nm.chooseHelp} ` : ""}{nm.noPromise}</p>
        </div>
      ) : null}
    </Card>
  );
}
