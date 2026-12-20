"use client";
// The checks of the editor page (spec 2.6 Part 1, 6.9): the instant code checks while the student types, the AI
// check on "Check my essay", the marks they draw, and what the student does with each item (accept or ignore a
// language fix, report a wrong comment). Nothing here stores the draft (spec 7.5).
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { checkEssay, reportComment } from "@/app/(app)/studio/actions";
import { studioText, studioUi } from "@/content/studio";
import { STUDIO } from "@/config/settings";
import type { InstantCheck } from "@/logic/essay-checks";
import { aiMarks, instantMarks, type TextMark } from "@/logic/studio-marks";
import type { EssayCheckView } from "@/services/essays-check";
import type { FixState } from "./check-lists";
import type { EssayEditorHandle } from "./editor";
import type { MarkGroup } from "./editor-marks";

/** How long the student pauses before the instant checks run again. A typing pause, not a product setting. */
const LIVE_DELAY_MS = 1500;

export interface CheckData {
  view: EssayCheckView;
  /** The plain text of each answer when it was checked. */
  texts: string[];
}

type Editors = RefObject<(EssayEditorHandle | null)[]>;

function summary(view: EssayCheckView): string {
  const ai = view.ai;
  switch (ai.status) {
    case "ready": {
      const fixes = ai.result.scorer.reduce((sum, s) => sum + s.topFixes.length, 0);
      const coach = ai.result.coach;
      return studioUi.panel.done(fixes, (coach?.comments.length ?? 0) + (coach?.anyUniversity.length ?? 0), coach?.language.length ?? 0);
    }
    case "busy":
      return studioText.ai.busy;
    case "format":
      return studioText.ai.format;
    case "limit":
      return studioText.ai.limit(ai.perDay);
    case "too_long":
      return studioText.ai.tooLong(STUDIO.draftMaxWords);
    case "empty":
      return studioText.ai.empty;
    case "refused":
      return studioText.refusal.message;
    default:
      return "";
  }
}

export function useStudioCheck({ editors, body, texts, settingsKey, initial, announce }: {
  editors: Editors;
  /** The draft as the services take it, or null when it cannot be sent (too long). */
  body: () => object | null;
  texts: readonly string[];
  /** Changes when the kind, focus or limit change: the instant checks run again. */
  settingsKey: string;
  initial: CheckData | null;
  announce: (text: string) => void;
}) {
  const [check, setCheck] = useState<CheckData | null>(initial);
  const [instant, setInstant] = useState<InstantCheck[]>(initial?.view.instant ?? []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fixStates, setFixStates] = useState<Record<string, FixState>>({});
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());
  const live = useRef(0);
  // The latest values, for callbacks the editors call later (an editor that just opened).
  const latest = useRef({ check, instant, fixStates });
  useEffect(() => {
    latest.current = { check, instant, fixStates };
  });

  /** Draws marks in every answer. Without a token, marks fit only an answer whose text did not change. */
  const draw = useCallback((group: MarkGroup, marks: readonly TextMark[], tokens: readonly (number | null)[] | null, texts: readonly string[] | null) => {
    editors.current.forEach((editor, i) => {
      if (!editor) return;
      const token = tokens?.[i] ?? null;
      const fits = token != null || !texts || editor.getText() === texts[i];
      editor.showMarks(group, fits ? marks.filter((m) => m.answer === i) : [], token);
    });
  }, [editors]);

  const hiddenItems = (states: Record<string, FixState>) => new Set(Object.entries(states).filter(([, s]) => s !== "changed").map(([item]) => item));

  /** A new editor (first load, a version opened) gets the marks of the check it shows. */
  const redraw = useCallback(() => {
    const { check: c, instant: i, fixStates: states } = latest.current;
    draw("instant", instantMarks(i), null, c?.texts ?? null);
    draw("ai", c && c.view.ai.status === "ready" ? aiMarks(c.view.ai.result, hiddenItems(states)) : [], null, c?.texts ?? null);
  }, [draw]);

  // The instant checks while the student types (spec 2.6 Step 1). Results that come late are dropped.
  const textKey = JSON.stringify(texts);
  useEffect(() => {
    if (pending) return;
    const timer = setTimeout(async () => {
      const draft = body();
      if (!draft) return;
      const tokens = editors.current.map((e) => e?.snapshot() ?? null);
      const seq = ++live.current;
      const res = await checkEssay({ ...draft, ai: false });
      if (seq !== live.current || !res.success) return;
      setInstant(res.data.instant);
      draw("instant", instantMarks(res.data.instant), tokens, null);
    }, LIVE_DELAY_MS);
    return () => clearTimeout(timer);
    // body() reads the same state as textKey and settingsKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textKey, settingsKey, pending]);

  const runCheck = async () => {
    const draft = body();
    if (!draft) {
      setError(studioText.ai.tooLong(STUDIO.draftMaxWords));
      return;
    }
    const tokens = editors.current.map((e) => e?.snapshot() ?? null);
    const sent = editors.current.map((e) => e?.getText() ?? "");
    live.current += 1;
    setPending(true);
    setError(null);
    const res = await checkEssay({ ...draft, ai: true });
    setPending(false);
    if (!res.success) {
      setError(res.error);
      announce(res.error);
      return;
    }
    setCheck({ view: res.data, texts: sent });
    setInstant(res.data.instant);
    setFixStates({});
    setReported(new Set());
    draw("instant", instantMarks(res.data.instant), tokens, null);
    draw("ai", res.data.ai.status === "ready" ? aiMarks(res.data.ai.result) : [], tokens, null);
    announce(summary(res.data));
  };

  /** Shows a stored check (a saved version) as the current one. */
  const showStored = (data: CheckData | null) => {
    live.current += 1;
    setCheck(data);
    setInstant(data?.view.instant ?? []);
    setFixStates({});
    setReported(new Set());
    latest.current = { check: data, instant: data?.view.instant ?? [], fixStates: {} };
    redraw();
  };

  const language = () => (check?.view.ai.status === "ready" ? (check.view.ai.result.coach?.language ?? []) : []);

  const accept = (item: string) => {
    const fix = language().find((l) => l.id === item);
    if (!fix) return;
    const done = editors.current[fix.range.answer]?.replace(item, fix.wrong, fix.right) ?? false;
    setFixStates((s) => ({ ...s, [item]: done ? "accepted" : "changed" }));
    announce(done ? studioUi.panel.accepted : studioUi.panel.changed);
  };

  const ignore = (item: string) => {
    editors.current.forEach((e) => e?.hide(item));
    setFixStates((s) => ({ ...s, [item]: "ignored" }));
    announce(studioUi.panel.ignored);
  };

  const inputKey = check?.view.inputKey ?? null;
  const report = inputKey
    ? async (item: string) => {
        const res = await reportComment({ inputKey, itemId: item });
        if (res.success) setReported((s) => new Set([...s, item]));
        announce(res.success ? studioText.ai.reportThanks : studioText.ai.reportFailed);
      }
    : null;

  const stale = !!check && texts.some((t, i) => t !== check.texts[i]);
  return { check, instant, pending, error, fixStates, reported, stale, runCheck, showStored, redraw, accept, ignore, report };
}
