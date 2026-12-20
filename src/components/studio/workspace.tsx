"use client";
// The editor page of one essay (spec 2.6 Part 1): the question box with the official link, the editor and its live
// counter, "Check my essay" and "Save version", the check panel with its four tabs, and the versions. The student
// writes; the AI only checks and points at words (spec 1.6 rule 4). Nothing is stored before Save version (spec
// 7.5); the unsaved draft is kept in this browser only.
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { openVersion, saveVersion } from "@/app/(app)/studio/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Panel } from "@/components/ui/surface";
import { studioUi } from "@/content/studio";
import { docToText, type Draft, type RichDoc } from "@/logic/essay-doc";
import { counterState } from "@/logic/studio-counter";
import { tabForItem, type PanelTab } from "@/logic/studio-marks";
import { draftStorageKey, kindsForRow } from "@/logic/studio-row";
import type { EssayListRow } from "@/logic/studio-list";
import type { EssayDetail, EssayVersionView } from "@/services/essays-versions";
import { itemDomId, type ItemActions } from "./check-bits";
import { CheckPanel } from "./check-panel";
import { CheckSheet } from "./check-sheet";
import { CounterBar } from "./counter-bar";
import { EssayEditor, type EssayEditorHandle } from "./editor";
import { OfficialLink, QuestionField, SettingsFields, TopicsList, type EssaySettings } from "./essay-fields";
import { describeItem } from "./item-text";
import { clearLocalDraft, readLocalDraft, writeLocalDraft, type LocalDraft } from "./local-draft";
import { MarkStatus } from "./mark-status";
import { useStudioCheck, type CheckData } from "./use-studio-check";
import { useWide } from "./use-wide";
import { EssayActions, VersionsList } from "./versions";

const e = studioUi.editor;
const AUTOSAVE_DELAY_MS = 800;

export interface WorkspaceProps {
  row: EssayListRow;
  universityId: string | null;
  essay: Pick<EssayDetail, "id" | "status" | "versions"> | null;
  latest: EssayVersionView | null;
  practiceDraft?: Draft;
}

const storedCheck = (v: EssayVersionView | null): CheckData | null =>
  v?.check ? { view: { inputKey: v.check.inputKey, instant: v.check.instant ?? [], ai: { status: "ready", origin: "stored", result: v.check.result } }, texts: v.draft.answers.map((a) => docToText(a.doc)) } : null;

const noopSubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function Workspace(props: WorkspaceProps) {
  const isClient = useIsClient();
  if (!isClient) {
    return (
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        <div className="min-w-0 space-y-6">
          <div className="h-44 rounded-2xl bg-card ring-1 ring-line" aria-hidden="true" />
          <div className="h-72 rounded-2xl bg-card ring-1 ring-line" aria-hidden="true" />
        </div>
        <div className="h-96 rounded-2xl bg-card ring-1 ring-line" aria-hidden="true" />
      </div>
    );
  }
  return <WorkspaceEditor {...props} />;
}

function WorkspaceEditor({ row, universityId, essay, latest, practiceDraft }: WorkspaceProps) {
  const router = useRouter();
  const wide = useWide();
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const count = row.answers;
  const ucas = row.kind === "ucas";
  const storageKey = draftStorageKey(row, universityId) + (practiceDraft ? ":practice" : "");
  const basedOn = latest?.number ?? null;
  const kinds = kindsForRow(row);

  const startSettings: EssaySettings = {
    kind: row.kind,
    focus: row.focus,
    title: row.title ?? "",
    limit: row.limit?.origin === "student" ? { value: String(row.limit.value), unit: row.limit.unit } : { value: "", unit: "words" },
  };
  const initialAnswers = latest?.draft.answers ?? practiceDraft?.answers ?? [];
  const startDocs = initialAnswers.slice(0, count).map((a) => a.doc);
  const startQuestions = Array.from({ length: count }, (_, i) => initialAnswers[i]?.question ?? "");

  const [initialLocal] = useState(() => {
    const local = readLocalDraft(storageKey);
    const fits = local && local.docs.length === count && local.questions.length === count && kinds.includes(local.kind);
    if (!fits) return null;
    return local;
  });
  const autoRestored = initialLocal != null && initialLocal.basedOn === basedOn;

  const editors = useRef<(EssayEditorHandle | null)[]>([]);
  const [docs] = useState<(RichDoc | null)[]>(() =>
    autoRestored ? initialLocal.docs : Array.from({ length: count }, (_, i) => startDocs[i] ?? null),
  );
  const [settings, setSettings] = useState<EssaySettings>(() =>
    autoRestored ? { kind: initialLocal.kind, focus: initialLocal.focus, title: initialLocal.title, limit: initialLocal.limit } : startSettings,
  );
  const [questions, setQuestions] = useState<string[]>(() => (autoRestored ? initialLocal.questions : startQuestions));
  const [texts, setTexts] = useState<string[]>(() =>
    autoRestored ? initialLocal.docs.map((d) => docToText(d)) : Array.from({ length: count }, (_, i) => (startDocs[i] ? docToText(startDocs[i]) : "")),
  );
  const [dirty, setDirty] = useState(autoRestored);
  const [found, setFound] = useState<LocalDraft | "restored" | null>(() => (autoRestored ? "restored" : initialLocal));
  const [message, setMessage] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState<number | null>(basedOn);
  const [ready, setReady] = useState(0);
  const [tab, setTab] = useState<PanelTab>("overview");
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [caret, setCaret] = useState<{ item: string; answer: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [pendingVersion, setPendingVersion] = useState<number | null>(null);
  const keepFocus = useRef(false);

  const announce = (text: string) => setSaid(text);

  const publishedLimit = row.publishedLimit;
  const ownValue = Number(settings.limit.value);
  const ownLimit = Number.isInteger(ownValue) && ownValue > 0 ? { value: ownValue, unit: settings.limit.unit } : null;
  const limit = publishedLimit ? { value: publishedLimit.value, unit: publishedLimit.unit } : ownLimit;
  const counter = counterState(settings.kind, texts, limit);

  const body = () => {
    const answers = editors.current.slice(0, count).map((ed, i) => ({ question: questions[i] ?? "", doc: ed?.getDoc() ?? null }));
    if (answers.length !== count || answers.some((a) => !a.doc)) return null;
    return {
      essayId: essay?.id ?? null, partId: row.partId, slot: row.slot, universityId,
      kind: settings.kind, focus: settings.focus, title: settings.title.trim() || null,
      limit: publishedLimit ? null : ownLimit,
      draft: { answers: answers.map((a) => ({ question: a.question, doc: a.doc as RichDoc })) },
    };
  };

  const checks = useStudioCheck({
    editors, body, texts, initial: storedCheck(latest), announce,
    settingsKey: JSON.stringify([settings.kind, settings.focus, limit]),
  });
  const result = checks.check?.view.ai.status === "ready" ? checks.check.view.ai.result : null;

  // Autosave in this browser a moment after the last change.
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      const current = editors.current.slice(0, count).map((ed) => ed?.getDoc() ?? null);
      if (current.some((d) => !d)) return;
      writeLocalDraft(storageKey, { v: 1, savedAt: new Date().toISOString(), basedOn, ...settings, questions, docs: current as RichDoc[] });
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, texts, questions, settings, storageKey, basedOn, count]);

  const changeText = (i: number) => (text: string) => {
    setTexts((t) => t.map((old, j) => (j === i ? text : old)));
    setDirty(true);
  };

  const putDocs = (next: readonly RichDoc[]) => next.forEach((doc, i) => editors.current[i]?.setDoc(doc));

  const restore = (local: LocalDraft) => {
    putDocs(local.docs);
    setQuestions(local.questions);
    setSettings({ kind: local.kind, focus: local.focus, title: local.title, limit: local.limit });
    setDirty(true);
    setFound(null);
  };
  const discard = () => {
    clearLocalDraft(storageKey);
    if (found === "restored") {
      putDocs(startDocs.length ? startDocs : Array.from({ length: count }, () => ({ type: "doc" as const, content: [{ type: "paragraph" as const }] })));
      setQuestions(startQuestions);
      setSettings(startSettings);
      setDirty(false);
    }
    setFound(null);
  };

  // ---- Items and marks ----

  const focusCard = (item: string) => requestAnimationFrame(() => document.getElementById(itemDomId(prefix, item))?.focus());
  const showItem = (item: string, how: "click" | "enter") => {
    setOpenItem(item);
    setTab(tabForItem(item));
    editors.current.forEach((ed) => ed?.openMark(item));
    if (how === "enter") {
      if (!wide) setSheet(true);
      focusCard(item);
    } else if (wide) {
      requestAnimationFrame(() => document.getElementById(itemDomId(prefix, item))?.scrollIntoView({ block: "nearest" }));
    }
  };
  const showInText = (item: string) => {
    setOpenItem(item);
    editors.current.forEach((ed) => ed?.openMark(item));
    const reveal = () => {
      if (!editors.current.some((ed) => ed?.reveal(item))) announce(studioUi.panel.changed);
    };
    if (sheet) {
      keepFocus.current = true;
      setSheet(false);
      requestAnimationFrame(() => {
        keepFocus.current = false;
        reveal();
      });
    } else reveal();
  };
  const actions: ItemActions = { idPrefix: prefix, openItem, onShow: showInText, onReport: checks.report, reported: checks.reported };
  const caretText = caret ? describeItem(caret.item, checks.instant, result) : null;
  const hasMarks = checks.instant.some((c) => c.ranges.length > 0 && c.severity !== "info" && c.severity !== "ok") || !!result;

  /** The next or previous marked words in one answer. */
  const step = (answer: number, direction: 1 | -1) => {
    if (!editors.current[answer]?.step(direction)) announce(studioUi.marks.none);
  };

  // ---- Save and versions ----

  const save = async () => {
    const draft = body();
    if (!draft) return setMessage(e.tooLongToSave);
    setSaving(true);
    const res = await saveVersion(draft);
    setSaving(false);
    if (!res.success) {
      setMessage(res.error);
      return announce(res.error);
    }
    clearLocalDraft(storageKey);
    setDirty(false);
    setFound(null);
    setCurrent(res.data.number);
    const text = e.saved(res.data.number, res.data.checked);
    setMessage(text);
    announce(text);
    if (!essay) router.replace(`/studio/essays/${res.data.essayId}`);
    else router.refresh();
  };

  const loadVersion = async (number: number) => {
    if (!essay) return;
    const res = await openVersion({ essayId: essay.id, number });
    if (!res.success) return setMessage(res.error);
    putDocs(res.data.draft.answers.slice(0, count).map((a) => a.doc));
    setQuestions(Array.from({ length: count }, (_, i) => res.data.draft.answers[i]?.question ?? ""));
    setDirty(false);
    setCurrent(number);
    checks.showStored(storedCheck(res.data));
    const text = studioUi.versions.opened(number);
    setMessage(text);
    announce(text);
  };

  const open = (number: number) => {
    if (!essay) return;
    if (dirty) {
      setPendingVersion(number);
      return;
    }
    void loadVersion(number);
  };

  const panel = (
    <CheckPanel
      instant={checks.instant}
      ai={checks.check?.view.ai ?? null}
      stale={checks.stale}
      ucas={ucas}
      topics={row.topics}
      tab={tab}
      onTab={setTab}
      actions={actions}
      fixStates={checks.fixStates}
      onAccept={checks.accept}
      onIgnore={checks.ignore}
    />
  );
  const allReady = docs != null && ready >= count;
  const counterId = `${prefix}-counter`;
  const noteId = `${prefix}-note`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
      <div className="min-w-0 space-y-6">
        <Panel className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <OfficialLink url={row.source?.url ?? null} />
          </div>
          <SettingsFields
            id={prefix}
            settings={settings}
            kinds={kinds}
            ownEssay={row.requirement === "own"}
            needsLimit={!publishedLimit}
            onChange={(next) => {
              setSettings(next);
              setDirty(true);
            }}
          />
          <TopicsList topics={row.topics} />
        </Panel>

        {found ? (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-info-soft px-4 py-3 text-sm text-ink">
            <p className="min-w-0 flex-1">{found === "restored" ? studioUi.local.restored : studioUi.local.found(new Date(found.savedAt).toLocaleString("en-GB"))}</p>
            {found !== "restored" ? <Button variant="secondary" onClick={() => restore(found)}>{studioUi.local.restore}</Button> : null}
            <Button variant="secondary" onClick={discard}>{studioUi.local.discard}</Button>
          </div>
        ) : null}

        {Array.from({ length: count }, (_, i) => {
          const labelId = `${prefix}-label-${i}`;
          return (
            <section key={i} aria-labelledby={labelId} className="space-y-3">
              <QuestionField
                id={`${prefix}-question-${i}`}
                label={count > 1 ? e.questionFor(i + 1) : e.question}
                value={questions[i] ?? ""}
                onChange={(value) => {
                  setQuestions((q) => q.map((old, j) => (j === i ? value : old)));
                  setDirty(true);
                }}
              />
              <h2 id={labelId} className="font-display text-lg font-semibold text-navy">{count > 1 ? e.labelFor(i + 1) : e.label}</h2>
              {docs ? (
                <EssayEditor
                  ref={(handle) => {
                    editors.current[i] = handle;
                  }}
                  id={`${prefix}-editor-${i}`}
                  labelledBy={labelId}
                  describedBy={`${counterId} ${noteId}`}
                  initialDoc={docs[i] ?? null}
                  onReady={() => {
                    setReady((n) => n + 1);
                    checks.redraw();
                  }}
                  onChange={changeText(i)}
                  onOpenMark={showItem}
                  onCaretMark={(item) => setCaret((c) => (item ? { item, answer: i } : c?.answer === i ? null : c))}
                />
              ) : (
                <div className="h-72 rounded-2xl bg-card ring-1 ring-line" aria-hidden="true" />
              )}
              <MarkStatus
                caret={caret?.answer === i ? caretText : null}
                hasMarks={hasMarks}
                onOpen={() => caret && showItem(caret.item, "enter")}
                onStep={(direction) => step(i, direction)}
              />
            </section>
          );
        })}

        <p id={noteId} className="text-sm text-ink">{e.note}</p>

        {/* The counter stays in view while the student scrolls through a long essay (spec 2.6 "live counter bar"). */}
        <div className="sticky bottom-(--bottom-bar) z-10 pt-2 pb-2">
          <CounterBar id={counterId} state={counter} />
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={checks.runCheck} disabled={!allReady || checks.pending}>
              {checks.pending ? e.checking : e.check}
            </Button>
            <Button variant="secondary" onClick={save} disabled={!allReady || saving}>
              {saving ? e.saving : e.save}
            </Button>
            {!wide ? (
              <Button variant="secondary" onClick={() => setSheet(true)}>{studioUi.panel.open}</Button>
            ) : null}
          </div>
          {checks.error ? <p role="alert" className="text-sm font-medium text-bad">{checks.error}</p> : null}
          {message ? <p className="text-sm text-ink">{message}</p> : dirty ? <p className="text-sm text-muted">{e.unsaved}</p> : null}
        </div>
        <p className="sr-only" aria-live="polite">{said}</p>

        <Panel className="space-y-4" labelledBy={`${prefix}-versions`}>
          <h2 id={`${prefix}-versions`} className="font-display text-xl font-semibold text-navy">{studioUi.versions.title}</h2>
          <VersionsList versions={essay?.versions ?? []} current={dirty ? null : current} busy={saving} onOpen={open} />
          {essay ? <EssayActions essayId={essay.id} status={essay.status} hasVersion={essay.versions.length > 0} onMessage={setMessage} /> : null}
        </Panel>
        <ConfirmDialog
          open={pendingVersion != null}
          onOpenChange={(isOpen) => {
            if (!isOpen) setPendingVersion(null);
          }}
          title={pendingVersion != null ? studioUi.versions.openTitle(pendingVersion) : ""}
          description={pendingVersion != null ? studioUi.versions.openConfirm(pendingVersion) : ""}
          confirmLabel={studioUi.versions.open}
          cancelLabel={e.cancel}
          onConfirm={() => {
            const target = pendingVersion;
            setPendingVersion(null);
            if (target != null) void loadVersion(target);
          }}
        />
      </div>

      {wide ? (
        <aside aria-labelledby={`${prefix}-panel-title`} className="min-w-0 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
          <Panel className="space-y-4">
            <h2 id={`${prefix}-panel-title`} className="font-display text-xl font-semibold text-navy">{studioUi.panel.title}</h2>
            {panel}
          </Panel>
        </aside>
      ) : (
        <CheckSheet open={sheet} onOpenChange={setSheet} keepFocus={() => keepFocus.current}>
          {panel}
        </CheckSheet>
      )}
    </div>
  );
}
