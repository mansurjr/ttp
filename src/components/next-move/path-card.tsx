// One pathway card (spec 2.4 screen): action, Now → Target, what it opens, money effect, deadline.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { Art } from "@/components/ui/art";
import { InfoTip, Panel, Stat, TILE } from "@/components/ui/surface";
import { AWARD_TONE, Badge } from "@/components/ui/ui";
import { t } from "@/content/en";
import { nm } from "@/content/next-move";
import { date, deadlineTime, type DisplayCurrency } from "@/lib/format";
import type { SourceRow } from "@/logic/evaluate";
import type { Change, OpenedProgram, OpportunityPath, PathDeadline } from "@/logic/opportunities";
import { shortName } from "@/components/matches/derive";
import { ChoosePathControls } from "./choose-path-button";
import { actionText, confirmedText, fundingText, nowTarget, type PathContext } from "./describe";
import { GROUP_TONE } from "./tones";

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
        {deadline.time ? <span className="text-muted">{deadlineTime(deadline.time, deadline.timezone)}</span> : null}
        <span className="text-muted">{nm.daysLeft(deadline.daysLeft)}</span>
      </span>
    );
  }
  if (lastCycle) {
    // One info icon on a last-cycle date: this year's date is not confirmed (spec 1.6 rule 2).
    return (
      <span className="inline-flex items-center gap-1">
        <span className="font-medium">{date(lastCycle.date)}</span>
        <InfoTip text={nm.lastCycle} />
      </span>
    );
  }
  return <span className="text-muted">{nm.deadlineNotConfirmed}</span>;
}

function programSources(program: OpenedProgram, sources?: Record<string, SourceRow>): SourceRow[] {
  if (!sources) return [];
  const ids = [
    program.deadline?.sourceId,
    program.lastCycle?.sourceId,
    ...program.funding.map((f) => f.sourceId),
    ...program.confirmed.map((c) => c.sourceId),
  ];
  const seen = new Set<string>();
  const out: SourceRow[] = [];
  for (const id of ids) {
    if (!id) continue;
    const src = sources[id];
    if (!src?.url || seen.has(src.url)) continue;
    seen.add(src.url);
    out.push(src);
  }
  return out.slice(0, 3);
}

function OpenedDetails({ program, change, sources, currency }: { program: OpenedProgram; change: Change; sources?: Record<string, SourceRow>; currency: DisplayCurrency }) {
  const cited = programSources(program, sources);
  return (
    <article className={`${TILE} space-y-4 text-sm`}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold text-navy">
            <Link href={`/universities/${program.slug}`} className="hover:text-blue hover:underline">
              {program.name}
            </Link>
          </h4>
          <p className="text-muted">{[program.programName, program.country].filter(Boolean).join(" · ")}</p>
        </div>
      </header>
      <dl className="space-y-3">
        <Row label={nm.moneyEffect}>
          <Badge tone={GROUP_TONE[program.group]}>{nm.groupName(program.group)}: {nm.groups[program.group].label}</Badge>
          {program.tuitionWaived && program.group === 4 ? <p className="mt-1 text-ink">{nm.tuitionWaivedOtherCosts}</p> : null}
          {program.decidedByUniversity ? <p className="mt-1 text-ink">{nm.decidedByUniversity}</p> : null}
        </Row>
        <Row label={nm.newFunding}>
          {program.funding.length ? (
            <ul className="space-y-1.5">
              {program.funding.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-muted">{fundingText(f, currency)}</span>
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
        {cited.length ? (
          <Row label={nm.sources}>
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {cited.map((src) => (
                <li key={src.id}>
                  <a href={src.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-blue hover:underline">
                    {src.page_title?.trim().slice(0, 40) || "Official source"}
                    <Icon icon={icons.external} size={11} />
                  </a>
                  <span className="ml-1 text-muted">
                    ({[src.academic_year, nm.checkedOn(date(src.checked_on))].filter(Boolean).join(" · ")})
                  </span>
                </li>
              ))}
            </ul>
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

export function PathCard({ path, best = false, chosen = false, sources, ctx }: {
  path: OpportunityPath;
  best?: boolean;
  chosen?: boolean;
  sources?: Record<string, SourceRow>;
  ctx: PathContext;
}) {
  const { change, opened, tooLate } = path;
  const longMove = change.kind === "country" || change.kind === "major";

  return (
    <Panel ring={chosen ? "accent" : best ? "strong" : "quiet"} className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {best ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-info-soft px-3 py-1 text-xs font-semibold text-info">
                <Icon icon={icons.nextMove} size={14} />
                {nm.best}
              </span>
            ) : null}
            {chosen ? <Badge tone="ok">{nm.chosen}</Badge> : null}
          </div>
          <h3 className="font-display text-lg font-semibold text-navy">{actionText(change)}</h3>
        </div>
        {/* The best card sits above the fold: load its medal at once (it can be the LCP image). */}
        {best ? <Art name="medal" size="md" eager className="-my-2" /> : null}
      </div>

      <dl className="grid gap-3 sm:grid-cols-2">
        <Stat className={TILE} label={nowTarget(change, ctx).label} value={<MoveValue change={change} ctx={ctx} />} size={longMove ? "text" : "normal"} />
        <Stat className={TILE} label={nm.newPrograms} value={`+${opened.length}`} tone={opened.length ? "text-ok" : "text-navy"} />
      </dl>

      {opened.length ? <div className="space-y-3">{opened.map((o) => <OpenedDetails key={o.slug} program={o} change={change} sources={sources} currency={ctx.currency} />)}</div> : null}

      {tooLate.length ? (
        <div className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn" role="note">
          <p className="font-semibold">{nm.tooLate}</p>
          {tooLate.map((o) => <p key={o.slug}>{nm.tooLateDetail(o.name, o.deadline?.daysLeft ?? 0)}</p>)}
        </div>
      ) : null}

      {path.blockedByCountry.length || path.newNotYet.length ? (
        <ul className="space-y-1 text-sm text-muted">
          {path.blockedByCountry.map((w) => <li key={`c-${w.slug}`}>{nm.blockedByCountry(w.name, w.country)}</li>)}
          {path.newNotYet.map((w) => <li key={`n-${w.slug}`}>{nm.newNotYet(w.name, w.blockers[0] ? nm.blockerReason(w.blockers[0]) : t.status.not_confirmed)}</li>)}
        </ul>
      ) : null}

      {opened.length ? (
        <ChoosePathControls
          pathId={path.id}
          initialChosen={chosen}
          firstSlug={opened[0].slug}
          firstName={shortName(opened[0].name)}
        />
      ) : null}
    </Panel>
  );
}
