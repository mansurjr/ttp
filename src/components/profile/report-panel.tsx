"use client";
// The AI profile report (spec F8): five blocks, each point tagged "From your profile" or "AI opinion", and
// missing information listed on its own, never called a weakness. "Refresh" rebuilds only if the plan changed.
// AI text is shown as plain text, never as HTML (spec 7.5).
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { refreshReport } from "@/app/(app)/profile/actions";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON, InfoTip, Panel, SectionTitle, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { profileText as p } from "@/content/profile";
import type { ReportPoint, ReportState, ReportView } from "./types";

const r = p.report;

/** "From your profile" or "AI opinion", with the profile field the point is based on (spec F8, 6.5). */
function Tag({ type, field }: { type: ReportPoint["type"] | "ai"; field?: string }) {
  const fact = type === "fact";
  const label = fact ? r.fromProfile : type === "opinion" ? r.aiOpinion : r.aiWritten;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${fact ? "bg-info-soft text-info" : "bg-off-soft text-off"}`}>
      <Icon icon={fact ? icons.profile : icons.aiOpinion} size={12} />
      {label}
      {field ? <span className="font-normal opacity-80">· {field}</span> : null}
    </span>
  );
}

function Block({ title, tag, children }: { title: string; tag?: boolean; children: ReactNode }) {
  return (
    <section className={`${TILE} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-navy">{title}</h3>
        {tag ? <Tag type="ai" /> : null}
      </div>
      {children}
    </section>
  );
}

function Points({ points, empty }: { points: ReportPoint[]; empty: string }) {
  if (!points.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {points.map((point, n) => (
        <li key={n} className="space-y-1.5">
          <p className="text-[15px] leading-relaxed text-ink">{point.text}</p>
          <Tag type={point.type} field={p.fieldLabels[point.based_on] ?? point.based_on} />
        </li>
      ))}
    </ul>
  );
}

function Report({ report }: { report: ReportView }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <Block title={r.summary} tag>
          <p className="text-[15px] leading-relaxed text-ink">{report.summary}</p>
        </Block>
      </div>
      <Block title={r.strengths}>
        <Points points={report.strengths} empty={r.noStrengths} />
      </Block>
      <Block title={r.improvements}>
        <Points points={report.improvements} empty={r.noImprovements} />
      </Block>
      <Block title={r.money} tag>
        <p className="text-[15px] leading-relaxed text-ink">{report.money_note}</p>
      </Block>
      <Block title={r.nextSteps} tag>
        <ol className="space-y-2.5">
          {report.next_steps.map((step, n) => (
            <li key={n} className="flex gap-3 text-[15px] leading-relaxed text-ink">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue text-xs font-semibold text-white">{n + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </Block>
      <div className="lg:col-span-2">
        <section className="space-y-3 rounded-xl bg-warn-soft/60 p-4">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-semibold text-navy">{r.missing}</h3>
            <InfoTip text={r.missingTip} />
          </div>
          {report.missing_information.length ? (
            <div className="flex flex-wrap items-center gap-2">
              {report.missing_information.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-sm text-ink ring-1 ring-line">
                  <Icon icon={icons.unknown} size={13} className="text-warn" />
                  {item}
                </span>
              ))}
              <Link href="/start" className={`${BUTTON.link} ml-1`}>
                {r.addMissing} <Icon icon={icons.next} size={14} />
              </Link>
            </div>
          ) : (
            <p className="text-sm text-ink">{r.noMissing}</p>
          )}
        </section>
      </div>
    </div>
  );
}

export function ReportPanel({ initial }: { initial: ReportState }) {
  const [state, setState] = useState(initial);
  const [note, setNote] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const refresh = () =>
    startTransition(async () => {
      const next = await refreshReport().catch((): ReportState => ({ status: "busy" }));
      setState(next);
      setNote(next.status === "ready" && next.origin !== "example" ? (next.origin === "saved" ? r.upToDate : r.rebuilt) : null);
    });

  const ready = state.status === "ready" ? state : null;
  return (
    <Panel labelledBy="profile-report" className="flex flex-col gap-6" ring={ready?.origin === "example" ? "quiet" : "accent"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SectionTitle id="profile-report" title={r.title} tip={r.tip} />
          {ready?.origin === "example" ? <Badge tone="warn">{r.savedExample}</Badge> : null}
        </div>
        <div className="flex items-center gap-3">
          {note && !pending ? (
            <span role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-ok animate-pop-in">
              <Icon icon={icons.verified} size={15} />
              {note}
            </span>
          ) : null}
          <button type="button" onClick={refresh} disabled={pending} aria-busy={pending} className={BUTTON.secondary}>
            <Icon icon={pending ? icons.working : icons.refresh} size={15} className={pending ? "animate-spin" : ""} />
            {pending ? r.refreshing : r.refresh}
          </button>
        </div>
      </div>

      {/* Spec 6.7: the saved example says plainly that it is not live, and the student can try the AI again. */}
      {ready?.origin === "example" ? (
        <div role="status" className="flex flex-col gap-3 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-2">
            <Icon icon={icons.warning} size={16} className="mt-0.5 shrink-0" />
            <span>{r.savedExampleTip}</span>
          </p>
          <button type="button" onClick={refresh} disabled={pending} className={BUTTON.primarySmall}>
            {r.retry}
          </button>
        </div>
      ) : null}

      {ready ? (
        <div className={`transition-opacity duration-200 ${pending ? "opacity-60" : "opacity-100"}`}>
          <Report report={ready.report} />
        </div>
      ) : (
        <div role="alert" className="flex flex-col gap-3 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-2">
            <Icon icon={icons.warning} size={16} className="mt-0.5" />
            <span>{state.status === "limit" ? r.limit : state.status === "no_student" ? r.noStudent : r.busy}</span>
          </p>
          {state.status === "busy" ? (
            <button type="button" onClick={refresh} disabled={pending} className={BUTTON.primarySmall}>
              {r.retry}
            </button>
          ) : null}
        </div>
      )}
    </Panel>
  );
}
