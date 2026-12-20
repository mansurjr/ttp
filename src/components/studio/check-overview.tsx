"use client";
// The Overview tab (spec 2.6 Part 1): the quick code checks, then for each answer whether it answers the question,
// a level in words for every rubric point with one reason, and the top 3 fixes (spec 6.8). Levels are words, never
// numbers, and the screen says that this is not a prediction (spec 1.6 rule 3).
import { Disclosure } from "@/components/ui/disclosure";
import { STUDIO } from "@/config/settings";
import { instantCheckText, studioText, studioUi } from "@/content/studio";
import type { InstantCheck } from "@/logic/essay-checks";
import { BASE_POINTS, EXTRA_POINTS, type Level } from "@/logic/essay-rubric";
import { instantItem } from "@/logic/studio-marks";
import type { EssayAiState } from "@/services/essays-check";
import { ItemCard, ItemList, Note, Quote, ReportButton, ShowButton, type ItemActions } from "./check-bits";

const p = studioUi.panel;

const LEVEL_LOOK: Record<Level, string> = { needs_work: "text-warn", getting_there: "text-warn", solid: "text-info", strong: "text-ok" };
const SEVERITY_LOOK = { fix: "text-bad", check: "text-warn", info: "text-info", ok: "text-ok" } as const;

function AiState({ ai }: { ai: EssayAiState }) {
  switch (ai.status) {
    case "busy":
      return <Note tone="warn">{studioText.ai.busy}</Note>;
    case "format":
      return <Note tone="warn">{studioText.ai.format}</Note>;
    case "limit":
      return <Note tone="warn">{studioText.ai.limit(ai.perDay)}</Note>;
    case "too_long":
      return <Note tone="warn">{studioText.ai.tooLong(STUDIO.draftMaxWords)}</Note>;
    case "empty":
      return <Note>{studioText.ai.empty}</Note>;
    case "refused":
      return (
        <div className="space-y-3 rounded-xl bg-info-soft px-4 py-3 text-sm leading-6 text-ink">
          <p className="font-medium text-navy">{studioText.refusal.message}</p>
          <ul className="list-disc space-y-1 pl-5">
            {studioText.refusal.questions.map((q) => <li key={q}>{q}</li>)}
          </ul>
        </div>
      );
    default:
      return null;
  }
}

export function QuickChecks({ instant, actions }: { instant: readonly InstantCheck[]; actions: ItemActions }) {
  if (!instant.length) return null;
  return (
    <ItemList title={p.quick} id={`${actions.idPrefix}-quick`}>
      {instant.map((check, index) => {
        const item = instantItem(index);
        return (
          <ItemCard key={item} item={item} actions={actions} buttons={check.ranges.length ? <ShowButton item={item} actions={actions} /> : null}>
            <p>
              <span className={`font-semibold ${SEVERITY_LOOK[check.severity]}`}>{p.severity[check.severity]}: </span>
              {instantCheckText(check)}
            </p>
          </ItemCard>
        );
      })}
    </ItemList>
  );
}

export function CheckOverview({ ai, ucas, actions }: { ai: EssayAiState | null; ucas: boolean; actions: ItemActions }) {
  if (!ai || ai.status === "not_requested") return <Note>{p.none}</Note>;
  if (ai.status !== "ready") return <AiState ai={ai} />;
  const result = ai.result;
  return (
    <div className="space-y-6">
      {result.sensitive ? <Note tone="info">{studioText.sensitive}</Note> : null}
      {ai.origin === "stored" ? <Note>{studioText.ai.stored}</Note> : null}
      {ai.origin === "practice" ? <Note>{studioText.ai.practice}</Note> : null}
      {result.scorer.map((s) => (
        <section key={s.answer} aria-label={ucas ? studioText.answer(s.answer + 1) : undefined} className="space-y-5">
          {ucas ? <h3 className="font-display text-lg font-semibold text-navy">{studioText.answer(s.answer + 1)}</h3> : null}
          <div className="rounded-xl bg-page p-4 text-sm leading-6 text-ink">
            <p>
              <span className="font-semibold text-navy">{p.answersQuestion} </span>
              {p.answers[s.answersQuestion]}
            </p>
            {s.missing.length ? (
              <div className="mt-2">
                <p className="font-medium text-navy">{p.missing}</p>
                <ul className="list-disc pl-5">
                  {s.missing.map((m) => <li key={m.id}>{m.text}</li>)}
                </ul>
              </div>
            ) : null}
          </div>

          <ItemList title={p.points} id={`${actions.idPrefix}-points-${s.answer}`}>
            {s.points.map((point) => (
              <ItemCard
                key={point.id}
                item={point.id}
                actions={actions}
                buttons={<>{point.evidence ? <ShowButton item={point.id} actions={actions} /> : null}<ReportButton item={point.id} actions={actions} /></>}
              >
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-semibold text-navy">{studioText.rubric[point.point].name}</span>
                  <span className={`font-semibold ${LEVEL_LOOK[point.level]}`}>{studioText.levels[point.level]}</span>
                </p>
                <p className="mt-1">{point.reason}</p>
                {point.evidence ? <div className="mt-2"><Quote text={point.evidence.quote} /></div> : null}
              </ItemCard>
            ))}
          </ItemList>
          <p className="text-sm text-muted">{studioText.notAPrediction}</p>

          <section aria-labelledby={`${actions.idPrefix}-fixes-${s.answer}`} className="space-y-3">
            <h3 id={`${actions.idPrefix}-fixes-${s.answer}`} className="font-display text-base font-semibold text-navy">{p.fixes}</h3>
            <ol className="space-y-3">
              {s.topFixes.map((fix, i) => (
                <ItemCard key={fix.id} item={fix.id} actions={actions} buttons={<ReportButton item={fix.id} actions={actions} />}>
                  <p>
                    <span className="font-semibold text-navy">{`${i + 1}. ${studioText.rubric[fix.point].name}: `}</span>
                    {fix.fix}
                  </p>
                  <p className="mt-1">
                    <span className="font-medium text-navy">{`${p.askYourself}: `}</span>
                    {fix.question}
                  </p>
                </ItemCard>
              ))}
            </ol>
          </section>
        </section>
      ))}
      {result.coach ? null : <Note tone="warn">{studioText.ai.partial}</Note>}
    </div>
  );
}

/** The public rubric, version 1 (spec 6.8: "The student can open it from the Essay Studio"). */
export function RubricDetails() {
  return (
    <Disclosure summary={p.rubric}>
      <dl className="space-y-3 px-5 pt-1 pb-5 text-sm leading-6 text-ink">
        {[...BASE_POINTS, ...EXTRA_POINTS].map((point) => (
          <div key={point}>
            <dt className="font-semibold text-navy">{studioText.rubric[point].name}</dt>
            <dd>{`${p.rubricLow}: ${studioText.rubric[point].needsWork}.`}</dd>
            <dd>{`${p.rubricHigh}: ${studioText.rubric[point].strong}.`}</dd>
          </div>
        ))}
      </dl>
    </Disclosure>
  );
}
