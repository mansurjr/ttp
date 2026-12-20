"use client";
// The Application Check board (spec 2.6 Part 4): the counts, one panel per part of the check, and in "One story" the
// AI part that runs only when the student presses the button (it counts against a daily limit, spec 6.6). The code
// lines come from the server; the AI lines are added here, so the counts stay right after a check.
// Uses shared Button, Panel, and Stat components instead of raw HTML button/tile styling.
import { useState, useTransition } from "react";
import { checkApplicationStory } from "@/app/(app)/studio/check/[universitySlug]/actions";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Panel, Stat } from "@/components/ui/surface";
import { applicationCheckText as a } from "@/content/application-check";
import { CHECK_SECTIONS, LINE_STATUSES, lineCounts, type CheckLine, type CheckSection } from "@/logic/application-check";
import type { StoryState } from "@/services/application-check";
import { CheckLines, STATUS_LOOK } from "./application-check-lines";

function Counts({ lines }: { lines: readonly CheckLine[] }) {
  const counts = lineCounts(lines);
  return (
    <section aria-labelledby="check-counts">
      <h2 id="check-counts" className="sr-only">{a.countsLabel}</h2>
      <dl className="grid grid-cols-3 gap-3">
        {LINE_STATUSES.map((status) => (
          <Stat
            key={status}
            size="big"
            value={counts[status]}
            label={
              <span className={`inline-flex items-center gap-1.5 font-semibold ${STATUS_LOOK[status].text}`}>
                <Icon icon={STATUS_LOOK[status].icon} size={16} />
                {a.statuses[status]}
              </span>
            }
            className="rounded-2xl bg-card p-3 ring-1 ring-line/60 sm:p-4"
          />
        ))}
      </dl>
    </section>
  );
}

function StoryMessage({ story }: { story: StoryState }) {
  switch (story.status) {
    case "ready":
      if (!story.lines.length) return <p>{a.story.none}</p>;
      return story.origin === "stored" ? <p>{a.story.stored}</p> : null;
    case "not_run":
      return null;
    case "no_essays":
      return <p>{a.story.noEssays}</p>;
    case "unavailable":
      return <p>{a.story.unavailable}</p>;
    case "busy":
      return <p>{a.story.busy}</p>;
    case "limit":
      return <p>{a.story.limit(story.perDay)}</p>;
  }
}

function StoryBlock({ slug, story, onRun, pending, error }: { slug: string; story: StoryState; onRun: () => void; pending: boolean; error: string | null }) {
  const canRun = story.status === "not_run" || story.status === "busy";
  return (
    <div className="mt-6 flex flex-col gap-4 border-t border-line pt-6">
      <h3 className="font-display text-lg font-semibold text-navy">{a.story.aiTitle}</h3>
      <div aria-live="polite" className="text-base leading-relaxed text-ink empty:hidden">
        {pending ? <p>{a.story.pending}</p> : error ? <p className="text-bad">{error}</p> : <StoryMessage story={story} />}
      </div>
      {story.status === "ready" && story.lines.length ? <CheckLines lines={story.lines} universitySlug={slug} /> : null}
      {canRun || error ? (
        <Button variant="primary" onClick={onRun} disabled={pending} aria-busy={pending} className="self-start">
          {story.status === "busy" || error ? a.retry : a.story.button}
        </Button>
      ) : null}
    </div>
  );
}

export function ApplicationCheckBoard({ slug, lines, initialStory }: { slug: string; lines: CheckLine[]; initialStory: StoryState }) {
  const [story, setStory] = useState(initialStory);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      setError(null);
      const answer = await checkApplicationStory(slug).catch(() => null);
      if (!answer) return setError(a.story.failed);
      if (!answer.success) return setError(answer.error);
      setStory(answer.data);
    });

  const aiLines = story.status === "ready" ? story.lines : [];
  const bySection = (section: CheckSection) => lines.filter((l) => l.section === section);

  return (
    <>
      <Counts lines={[...lines, ...aiLines]} />
      {CHECK_SECTIONS.map((section) => {
        const own = bySection(section);
        if (!own.length && section !== "story") return null;
        const id = `check-${section}`;
        return (
          <Panel key={section} labelledBy={id} className="flex flex-col gap-5">
            <h2 id={id} className="font-display text-xl font-semibold text-navy">{a.sections[section]}</h2>
            {own.length ? <CheckLines lines={own} universitySlug={slug} /> : null}
            {section === "story" ? <StoryBlock slug={slug} story={story} onRun={run} pending={pending} error={error} /> : null}
          </Panel>
        );
      })}
    </>
  );
}
