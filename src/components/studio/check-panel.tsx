"use client";
// The check panel (spec 2.6 Part 1): four tabs next to the text — Overview, Comments, Language and Facts.
// Built on the shared Radix Tabs component so keyboard navigation and ARIA tab bindings come from Radix.
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { studioText, studioUi } from "@/content/studio";
import type { InstantCheck } from "@/logic/essay-checks";
import type { PanelTab } from "@/logic/studio-marks";
import type { EssayAiState } from "@/services/essays-check";
import { Note, type ItemActions } from "./check-bits";
import { CommentsTab, FactsTab, LanguageTab, type FixState } from "./check-lists";
import { CheckOverview, QuickChecks, RubricDetails } from "./check-overview";

const p = studioUi.panel;

export interface CheckPanelProps {
  instant: readonly InstantCheck[];
  ai: EssayAiState | null;
  /** The text changed after the AI check. */
  stale: boolean;
  ucas: boolean;
  /** Topics the university says the statement must cover (spec 5.6), shown before and after a check. */
  topics: readonly string[];
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  actions: ItemActions;
  fixStates: Readonly<Record<string, FixState>>;
  onAccept: (item: string) => void;
  onIgnore: (item: string) => void;
}

export function CheckPanel(props: CheckPanelProps) {
  const { ai, tab, onTab, actions } = props;
  const coach = ai?.status === "ready" ? ai.result.coach : null;
  const counts: Record<PanelTab, number> = {
    overview: props.instant.length + (ai?.status === "ready" ? ai.result.scorer.reduce((sum, s) => sum + s.topFixes.length, 0) : 0),
    comments: (coach?.comments.length ?? 0) + (coach?.anyUniversity.length ?? 0),
    language: coach?.language.filter((l) => !props.fixStates[l.id] || props.fixStates[l.id] === "changed").length ?? 0,
    facts: (coach?.facts.length ?? 0) + props.topics.length,
  };

  const noCoach = <Note>{ai?.status === "ready" ? studioText.ai.partial : p.none}</Note>;

  const items: TabItem<PanelTab>[] = [
    {
      value: "overview",
      label: p.tabs.overview,
      count: counts.overview,
      ariaLabel: p.tabCount(p.tabs.overview, counts.overview),
      content: (
        <div className="space-y-6">
          {props.stale ? <Note tone="warn">{p.stale}</Note> : null}
          <QuickChecks instant={props.instant} actions={actions} />
          <CheckOverview ai={ai} ucas={props.ucas} actions={actions} />
          <RubricDetails />
        </div>
      ),
    },
    {
      value: "comments",
      label: p.tabs.comments,
      count: counts.comments,
      ariaLabel: p.tabCount(p.tabs.comments, counts.comments),
      content: coach ? <CommentsTab coach={coach} actions={actions} /> : noCoach,
    },
    {
      value: "language",
      label: p.tabs.language,
      count: counts.language,
      ariaLabel: p.tabCount(p.tabs.language, counts.language),
      content: coach
        ? <LanguageTab coach={coach} actions={actions} states={props.fixStates} onAccept={props.onAccept} onIgnore={props.onIgnore} />
        : noCoach,
    },
    {
      value: "facts",
      label: p.tabs.facts,
      count: counts.facts,
      ariaLabel: p.tabCount(p.tabs.facts, counts.facts),
      content: <FactsTab coach={coach} topics={props.topics} actions={actions} />,
    },
  ];

  return <Tabs value={tab} onValueChange={onTab} label={p.title} items={items} columns={2} />;
}
