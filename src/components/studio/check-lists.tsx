"use client";
// The Comments, Language and Facts tabs (spec 2.6 Part 1). Every item points to words that are really in the draft
// (the server checks drop the rest, spec 6.5). A language fix replaces only its own words, one by one, when the
// student accepts it; the AI never adds any other text (spec 1.6 rule 4).
import type { EssayAiResult } from "@/ai/essay-schemas";
import { Button } from "@/components/ui/button";
import { studioText, studioUi } from "@/content/studio";
import { ItemCard, ItemList, Note, Quote, ReportButton, ShowButton, type ItemActions } from "./check-bits";

const p = studioUi.panel;
type Coach = NonNullable<EssayAiResult["coach"]>;

/** What the student did with a language fix. "changed" = the words changed after the check. */
export type FixState = "accepted" | "ignored" | "changed";

export function CommentsTab({ coach, actions }: { coach: Coach; actions: ItemActions }) {
  if (!coach.comments.length && !coach.anyUniversity.length) return <Note>{p.noComments}</Note>;
  return (
    <div className="space-y-6">
      {coach.comments.length ? (
        <ItemList id={`${actions.idPrefix}-comments`}>
          {coach.comments.map((c) => (
            <ItemCard key={c.id} item={c.id} actions={actions} buttons={<><ShowButton item={c.id} actions={actions} /><ReportButton item={c.id} actions={actions} /></>}>
              <p className="font-semibold text-navy">{p.commentKinds[c.kind]}</p>
              <Quote text={c.quote} />
              <p className="mt-1">{c.text}</p>
            </ItemCard>
          ))}
        </ItemList>
      ) : null}
      {coach.anyUniversity.length ? (
        <ItemList title={p.anyUniversityTitle} id={`${actions.idPrefix}-any`}>
          {coach.anyUniversity.map((u) => (
            <ItemCard key={u.id} item={u.id} actions={actions} buttons={<><ShowButton item={u.id} actions={actions} /><ReportButton item={u.id} actions={actions} /></>}>
              <Quote text={u.quote} />
              <p className="mt-1">{studioText.anyUniversity}</p>
            </ItemCard>
          ))}
        </ItemList>
      ) : null}
    </div>
  );
}

export function LanguageTab({ coach, actions, states, onAccept, onIgnore }: {
  coach: Coach;
  actions: ItemActions;
  states: Readonly<Record<string, FixState>>;
  onAccept: (item: string) => void;
  onIgnore: (item: string) => void;
}) {
  if (!coach.language.length) return <Note>{p.noLanguage}</Note>;
  return (
    <ItemList id={`${actions.idPrefix}-language`}>
      {coach.language.map((l) => {
        const state = states[l.id];
        const buttons = state === "accepted" || state === "ignored"
          ? <><span className="inline-flex min-h-11 items-center text-sm text-muted">{state === "accepted" ? p.accepted : p.ignored}</span><ReportButton item={l.id} actions={actions} /></>
          : (
            <>
              <Button variant="small" onClick={() => onAccept(l.id)} aria-label={`${p.accept}: ${l.right}`}>{p.accept}</Button>
              <Button variant="small" onClick={() => onIgnore(l.id)} aria-label={`${p.ignore}: ${l.wrong}`}>{p.ignore}</Button>
              <ShowButton item={l.id} actions={actions} />
              <ReportButton item={l.id} actions={actions} />
            </>
          );
        return (
          <ItemCard key={l.id} item={l.id} actions={actions} buttons={buttons}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="font-medium text-muted">{p.wrong}</dt>
              <dd className="font-medium text-bad line-through decoration-2">{l.wrong}</dd>
              <dt className="font-medium text-muted">{p.right}</dt>
              <dd className="font-semibold text-ok">{l.right}</dd>
              <dt className="font-medium text-muted">{p.rule}</dt>
              <dd>{l.rule}</dd>
            </dl>
            {state === "changed" ? <p className="mt-2 font-medium text-warn">{p.changed}</p> : null}
          </ItemCard>
        );
      })}
    </ItemList>
  );
}

export function FactsTab({ coach, topics, actions }: { coach: Coach | null; topics: readonly string[]; actions: ItemActions }) {
  const facts = coach?.facts ?? [];
  if (!facts.length && !topics.length) return <Note>{coach ? p.noFacts : p.none}</Note>;
  const profile = facts.filter((f) => f.kind === "profile");
  const unverified = facts.filter((f) => f.kind === "cannot_verify");
  return (
    <div className="space-y-6">
      {topics.length ? (
        <ItemList title={p.topics} id={`${actions.idPrefix}-topics`}>
          {topics.map((topic) => {
            const found = coach?.topics.find((t) => t.topic.toLowerCase() === topic.toLowerCase());
            const status = found ? p.topicStatus[found.status] : p.topicNotChecked;
            const item = found?.id ?? `topic-${topic}`;
            return (
              <ItemCard
                key={topic}
                item={item}
                actions={actions}
                buttons={found ? <>{found.range ? <ShowButton item={found.id} actions={actions} /> : null}<ReportButton item={found.id} actions={actions} /></> : null}
              >
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-semibold text-navy">{topic}</span>
                  <span className={found?.status === "covered" ? "font-semibold text-ok" : found ? "font-semibold text-warn" : "text-muted"}>{status}</span>
                </p>
                {found?.quote ? <Quote text={found.quote} /> : null}
              </ItemCard>
            );
          })}
        </ItemList>
      ) : null}
      {[
        { title: p.profile, list: profile, key: "profile" },
        { title: p.cannotVerify, list: unverified, key: "unverified" },
      ].map((group) =>
        group.list.length ? (
          <ItemList key={group.key} title={group.title} id={`${actions.idPrefix}-${group.key}`}>
            {group.list.map((f) => (
              <ItemCard key={f.id} item={f.id} actions={actions} buttons={<><ShowButton item={f.id} actions={actions} /><ReportButton item={f.id} actions={actions} /></>}>
                <Quote text={f.quote} />
                <p className="mt-1">{f.text}</p>
              </ItemCard>
            ))}
          </ItemList>
        ) : null,
      )}
      {coach && !facts.length ? <Note>{p.noFacts}</Note> : null}
    </div>
  );
}
