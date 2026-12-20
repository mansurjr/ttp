// What the essay editor can do (owner decision, 20 Dec 2026): paragraphs, bold, italic, a bullet list, undo and
// redo. Nothing else, so the text stays close to what an application form keeps, and the doc always fits
// RichDocSchema (src/logic/essay-doc.ts). Marks of the checks are added as a plugin (editor-marks.ts).
import Placeholder from "@tiptap/extension-placeholder";
import { Extension, Node, mergeAttributes } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { marksPlugin, type MarkCallbacks } from "./editor-marks";

/**
 * A list item with one paragraph and no Tab key: lists do not nest, and Tab always moves on to the next control,
 * so the editor never traps the keyboard (WCAG 2.1.2).
 */
const EssayListItem = Node.create({
  name: "listItem",
  content: "paragraph",
  defining: true,
  parseHTML: () => [{ tag: "li" }],
  renderHTML: ({ HTMLAttributes }) => ["li", mergeAttributes(HTMLAttributes), 0],
  addKeyboardShortcuts() {
    return { Enter: () => this.editor.commands.splitListItem(this.name) };
  },
});

export function essayExtensions(placeholder: string, callbacks?: MarkCallbacks) {
  return [
    StarterKit.configure({
      blockquote: false,
      code: false,
      codeBlock: false,
      hardBreak: false,
      heading: false,
      horizontalRule: false,
      link: false,
      listItem: false,
      orderedList: false,
      strike: false,
      trailingNode: false,
      // Underlines belong to the checks, so the student cannot confuse their own with ours.
      underline: false,
    }),
    EssayListItem,
    Placeholder.configure({ placeholder }),
    Extension.create({ name: "studioMarks", addProseMirrorPlugins: () => [marksPlugin(callbacks)] }),
  ];
}
