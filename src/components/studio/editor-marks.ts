// Marks on the draft: instant-check underlines and AI comment highlights (owner decision, 20 Dec 2026). They are
// ProseMirror decorations: drawn over the words, never part of the document, so the AI never adds or changes text
// (spec 1.6 rule 4). Marks follow the text as the student types. A check of an older text is placed through the
// changes made since it was sent ("tracks"), so it lands on the same words.
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Mapping } from "@tiptap/pm/transform";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { pickMark, type MarkTone } from "@/logic/studio-marks";

export type MarkGroup = "instant" | "ai";

export interface PlacedMark {
  id: string;
  item: string;
  tone: MarkTone;
  quiet: boolean;
  group: MarkGroup;
  from: number;
  to: number;
}

interface MarkSpec {
  id: string;
  item: string;
  tone: MarkTone;
  quiet: boolean;
  group: MarkGroup;
  /** The stronger look of the open item, drawn on top. */
  overlay?: boolean;
}

interface MarksState {
  set: DecorationSet;
  /** The item open in the check panel: drawn stronger, and its quiet marks are drawn. */
  open: string | null;
  tracks: { token: number; mapping: Mapping }[];
}

type Meta =
  | { type: "track"; token: number }
  | { type: "set"; group: MarkGroup; marks: PlacedMark[]; token: number | null }
  | { type: "open"; item: string | null }
  | { type: "remove"; item: string };

export interface MarkCallbacks {
  /** A click on a mark ("click"), or Enter while exactly its words are selected ("enter"). */
  onOpen: (item: string, how: "click" | "enter") => void;
  /** The caret moved onto a mark (or off all marks), for the status line that screen readers read. */
  onCaret: (item: string | null) => void;
}

const key = new PluginKey<MarksState>("studio-marks");
const viewCallbacks = new WeakMap<EditorView, MarkCallbacks>();
/** Checks still on their way: more than this many at once is not possible with one button. */
const MAX_TRACKS = 4;
let nextToken = 1;

/** Updates the click/keyboard callbacks for an editor view from an effect, keeping render free of ref access. */
export function setMarkCallbacks(view: EditorView, callbacks: MarkCallbacks | null): void {
  if (callbacks) viewCallbacks.set(view, callbacks);
  else viewCallbacks.delete(view);
}

function decoration(m: PlacedMark): Decoration {
  const spec: MarkSpec = { id: m.id, item: m.item, tone: m.tone, quiet: m.quiet, group: m.group };
  const look = `studio-mark studio-mark-${m.tone}${m.quiet ? " studio-mark-quiet" : ""}`;
  return Decoration.inline(m.from, m.to, { class: look, "data-mark": m.item }, { ...spec, inclusiveStart: false, inclusiveEnd: false });
}

const specOf = (d: Decoration) => d.spec as MarkSpec;

function marksIn(state: EditorState, from?: number, to?: number): PlacedMark[] {
  const s = key.getState(state);
  if (!s) return [];
  return s.set
    .find(from, to, (spec: MarkSpec) => !spec.overlay)
    .map((d) => ({ ...specOf(d), from: d.from, to: d.to }));
}

/** The item of the mark at a place, using the same choice as the panel (shortest drawn mark first). */
function itemAt(state: EditorState, from: number, to = from): string | null {
  const open = key.getState(state)?.open ?? null;
  const hits = marksIn(state, from, to).filter((m) => m.from <= from && m.to >= to);
  return pickMark(hits, open)?.item ?? null;
}

export function marksPlugin(initialCallbacks?: MarkCallbacks): Plugin<MarksState> {
  const callbacksFor = (view: EditorView) => viewCallbacks.get(view) ?? initialCallbacks;
  return new Plugin<MarksState>({
    key,
    state: {
      init: () => ({ set: DecorationSet.empty, open: null, tracks: [] }),
      apply(tr, value) {
        let { set, tracks } = value;
        let open = value.open;
        if (tr.docChanged) {
          set = set.map(tr.mapping, tr.doc);
          tracks = tracks.map((t) => {
            const mapping = t.mapping.slice();
            mapping.appendMapping(tr.mapping);
            return { token: t.token, mapping };
          });
        }
        const meta = tr.getMeta(key) as Meta | undefined;
        if (meta?.type === "track") tracks = [...tracks, { token: meta.token, mapping: new Mapping() }].slice(-MAX_TRACKS);
        if (meta?.type === "open") open = meta.item;
        if (meta?.type === "remove") set = set.remove(set.find(undefined, undefined, (spec: MarkSpec) => spec.item === meta.item));
        if (meta?.type === "set") {
          const track = meta.token == null ? null : tracks.find((t) => t.token === meta.token);
          const size = tr.doc.content.size;
          const placed = meta.token != null && !track
            ? []
            : meta.marks.flatMap((m) => {
                const from = track ? track.mapping.map(m.from, 1) : m.from;
                const to = track ? track.mapping.map(m.to, -1) : m.to;
                return to > from && from >= 0 && to <= size ? [decoration({ ...m, from, to })] : [];
              });
          set = set.remove(set.find(undefined, undefined, (spec: MarkSpec) => spec.group === meta.group)).add(tr.doc, placed);
        }
        return { set, open, tracks };
      },
    },
    props: {
      decorations(state) {
        const s = key.getState(state);
        if (!s) return null;
        if (!s.open) return s.set;
        const overlay = s.set
          .find(undefined, undefined, (spec: MarkSpec) => spec.item === s.open && !spec.overlay)
          .map((d) => Decoration.inline(d.from, d.to, { class: "studio-mark-open" }, { ...specOf(d), overlay: true }));
        return overlay.length ? s.set.add(state.doc, overlay) : s.set;
      },
      handleClick(view, pos) {
        const item = itemAt(view.state, pos);
        if (item) callbacksFor(view)?.onOpen(item, "click");
        // The caret still moves, so the student can type at once.
        return false;
      },
      handleKeyDown(view, event) {
        if (event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false;
        const { from, to, empty } = view.state.selection;
        if (empty) return false;
        const exact = marksIn(view.state, from, to).find((m) => m.from === from && m.to === to);
        if (!exact) return false;
        callbacksFor(view)?.onOpen(exact.item, "enter");
        return true;
      },
    },
    view() {
      let last: string | null = null;
      return {
        update(view) {
          const { from, to } = view.state.selection;
          const item = itemAt(view.state, from, to);
          if (item === last) return;
          last = item;
          callbacksFor(view)?.onCaret(item);
        },
      };
    },
  });
}

const send = (view: EditorView, meta: Meta) => view.dispatch(view.state.tr.setMeta(key, meta).setMeta("addToHistory", false));

/** Starts following the changes from now on, for a check of the current text. */
export function trackChanges(view: EditorView): number {
  const token = nextToken++;
  send(view, { type: "track", token });
  return token;
}

/** Replaces the marks of one group. Positions are in the text of `token` (or the current text when null). */
export function setMarks(view: EditorView, group: MarkGroup, marks: PlacedMark[], token: number | null): void {
  send(view, { type: "set", group, marks, token });
}

export function openMark(view: EditorView, item: string | null): void {
  if ((key.getState(view.state)?.open ?? null) !== item) send(view, { type: "open", item });
}

export function removeMark(view: EditorView, item: string): void {
  send(view, { type: "remove", item });
}

/** Every drawn mark, in reading order (quiet marks only while open). */
export function shownMarks(state: EditorState): PlacedMark[] {
  const open = key.getState(state)?.open ?? null;
  return marksIn(state)
    .filter((m) => !m.quiet || m.item === open)
    .sort((a, b) => a.from - b.from || a.to - b.to);
}

/** Selects the words of an item and scrolls them into view. false = the item has no marks any more. */
export function selectMark(view: EditorView, item: string): boolean {
  const mark = marksIn(view.state).filter((m) => m.item === item).sort((a, b) => a.from - b.from)[0];
  if (!mark) return false;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, mark.from, mark.to)).scrollIntoView());
  return true;
}

/** The next (1) or previous (-1) drawn mark from the caret, going round at the end. Selects it. */
export function stepMark(view: EditorView, direction: 1 | -1): string | null {
  const marks = shownMarks(view.state);
  if (!marks.length) return null;
  const at = view.state.selection.from;
  const next = direction === 1 ? (marks.find((m) => m.from > at) ?? marks[0]) : ([...marks].reverse().find((m) => m.from < at) ?? marks[marks.length - 1]);
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, next.from, next.to)).scrollIntoView());
  return next.item;
}

const same = (a: string, b: string) => a.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().toLowerCase() === b.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Accepts one language fix: replaces only the marked words with the fix, and only when they are still the words
 * the check saw. The student can undo it. false = the words changed, so nothing is replaced.
 */
export function replaceMarkedWords(view: EditorView, item: string, wrong: string, right: string): boolean {
  const mark = marksIn(view.state).find((m) => m.item === item);
  if (!mark || !same(view.state.doc.textBetween(mark.from, mark.to, "\n"), wrong)) return false;
  view.dispatch(view.state.tr.insertText(right, mark.from, mark.to).setMeta(key, { type: "remove", item } satisfies Meta));
  return true;
}
