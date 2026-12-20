"use client";
// The essay editor (spec 2.6 Part 1 "Editor"; owner decision, 20 Dec 2026: rich text instead of a plain box).
// The student writes here; checks only draw marks on the words (editor-marks.ts). Paste keeps paragraphs and drops
// other formatting (editor-paste.ts). The text for every check is the plain text of the doc (docToText), the same
// text the server checks, so a check's range lands on the same words here.
import "./studio.css";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { studioUi } from "@/content/studio";
import { RichDocSchema, docPositionIn, docToText, type RichDoc } from "@/logic/essay-doc";
import type { TextMark } from "@/logic/studio-marks";
import { essayExtensions } from "./editor-extensions";
import { openMark, removeMark, replaceMarkedWords, selectMark, setMarkCallbacks, setMarks, stepMark, trackChanges, type MarkGroup } from "./editor-marks";
import { plainSlice } from "./editor-paste";
import { EditorToolbar } from "./editor-toolbar";

export interface EssayEditorHandle {
  /** The doc as RichDocSchema checks it, or null when it does not fit (too long). */
  getDoc(): RichDoc | null;
  getText(): string;
  /** Puts another text in the editor (opening a saved version). Undo can bring the old one back. */
  setDoc(doc: RichDoc): void;
  /** Remembers the text now, for a check that is sent now. The marks of its answer use this token. */
  snapshot(): number | null;
  /** Draws the marks of a check. Ranges are in the plain text of the snapshot (or of the current text). */
  showMarks(group: MarkGroup, marks: readonly TextMark[], token: number | null): void;
  openMark(item: string | null): void;
  /** Selects an item's words and moves focus to them. false = the words are not in the text any more. */
  reveal(item: string): boolean;
  /** Selects the next or previous marked words; returns their item. */
  step(direction: 1 | -1): string | null;
  /** Accepts a language fix on exactly its words. false = the words changed. */
  replace(item: string, wrong: string, right: string): boolean;
  hide(item: string): void;
  focus(): void;
}

const MAX_SNAPSHOTS = 4;

export function EssayEditor({ id, labelledBy, describedBy, initialDoc, onReady, onChange, onOpenMark, onCaretMark, ref }: {
  id: string;
  labelledBy: string;
  describedBy?: string;
  initialDoc: RichDoc | null;
  /** The editor is made (in the browser, after the first render). */
  onReady?: () => void;
  onChange: (text: string, doc: RichDoc | null) => void;
  /** A click on marked words, or Enter while exactly they are selected. */
  onOpenMark: (item: string, how: "click" | "enter") => void;
  onCaretMark: (item: string | null) => void;
  ref?: Ref<EssayEditorHandle>;
}) {
  // The latest callbacks, so the editor (made once) always calls the current ones.
  const calls = useRef({ onReady, onChange, onOpenMark, onCaretMark });
  useEffect(() => {
    calls.current = { onReady, onChange, onOpenMark, onCaretMark };
  });
  const snapshots = useRef(new Map<number, JSONContent>());

  const editor = useEditor({
    // Rendered in the browser only, so the server and the first browser render agree (Next.js hydration).
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    extensions: essayExtensions(studioUi.editor.placeholder),
    content: initialDoc ?? undefined,
    editorProps: {
      attributes: {
        id: `${id}-input`,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelledBy,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        spellcheck: "true",
        // The card around the editor draws the focus ring.
        "data-no-focus-ring": "",
        class: "studio-prose",
      },
      transformPasted: (slice, view) => plainSlice(slice, view.state.schema),
    },
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON();
      const parsed = RichDocSchema.safeParse(json);
      calls.current.onChange(docToText(json), parsed.success ? parsed.data : null);
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    setMarkCallbacks(editor.view, { onOpen: onOpenMark, onCaret: onCaretMark });
    return () => {
      if (!editor.isDestroyed) setMarkCallbacks(editor.view, null);
    };
  }, [editor, onOpenMark, onCaretMark]);

  useEffect(() => {
    if (editor) calls.current.onReady?.();
  }, [editor]);

  useImperativeHandle(ref, (): EssayEditorHandle => {
    const view = () => (editor && !editor.isDestroyed ? editor.view : null);
    return {
      getDoc: () => {
        if (!editor) return initialDoc;
        const parsed = RichDocSchema.safeParse(editor.getJSON());
        return parsed.success ? parsed.data : null;
      },
      getText: () => (editor ? docToText(editor.getJSON()) : initialDoc ? docToText(initialDoc) : ""),
      setDoc: (doc) => {
        editor?.commands.setContent(doc, { emitUpdate: true });
      },
      snapshot: () => {
        const v = view();
        if (!v || !editor) return null;
        const token = trackChanges(v);
        const map = snapshots.current;
        map.set(token, editor.getJSON());
        for (const old of [...map.keys()].slice(0, Math.max(0, map.size - MAX_SNAPSHOTS))) map.delete(old);
        return token;
      },
      showMarks: (group, marks, token) => {
        const v = view();
        if (!v || !editor) return;
        const doc = (token != null ? snapshots.current.get(token) : null) ?? editor.getJSON();
        const placed = marks.map((m) => ({ id: m.id, item: m.item, tone: m.tone, quiet: m.quiet, group, from: docPositionIn(doc, m.start), to: docPositionIn(doc, m.end) }));
        setMarks(v, group, placed, token != null && snapshots.current.has(token) ? token : null);
      },
      openMark: (item) => {
        const v = view();
        if (v) openMark(v, item);
      },
      reveal: (item) => {
        const v = view();
        if (!v || !selectMark(v, item)) return false;
        v.focus();
        return true;
      },
      step: (direction) => {
        const v = view();
        if (!v) return null;
        const item = stepMark(v, direction);
        v.focus();
        return item;
      },
      replace: (item, wrong, right) => {
        const v = view();
        return v ? replaceMarkedWords(v, item, wrong, right) : false;
      },
      hide: (item) => {
        const v = view();
        if (v) removeMark(v, item);
      },
      focus: () => editor?.commands.focus(),
    };
  }, [editor, initialDoc]);

  return (
    <div className="rounded-2xl bg-card ring-1 ring-field-line/70 focus-within:ring-2 focus-within:ring-blue-ink">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-2 py-1">
        {editor ? <EditorToolbar editor={editor} controls={`${id}-input`} /> : <div className="h-11" aria-hidden="true" />}
      </div>
      <div className="px-4 py-4 sm:px-6">
        {editor ? <EditorContent editor={editor} /> : <p className="studio-prose text-muted">{studioUi.editor.loading}</p>}
      </div>
    </div>
  );
}
