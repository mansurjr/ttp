"use client";
// The formatting toolbar of the essay editor: built on Radix Toolbar + shared Button.
// Tab enters it once; arrow keys, Home and End move between buttons via Radix roving tabindex.
import {
  ArrowTurnBackwardIcon, ArrowTurnForwardIcon, LeftToRightListBulletIcon, TextBoldIcon, TextItalicIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";
import { useEditorState, type Editor } from "@tiptap/react";
import { Toolbar } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { studioUi } from "@/content/studio";

const e = studioUi.editor;

interface ToolButton {
  key: string;
  label: string;
  icon: IconSvgElement;
  shortcut: string;
  pressed?: boolean;
  disabled?: boolean;
  run: () => void;
}

export function EditorToolbar({ editor, controls }: { editor: Editor; controls: string }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      bold: ed.isActive("bold"),
      italic: ed.isActive("italic"),
      bullets: ed.isActive("bulletList"),
      canUndo: ed.can().undo(),
      canRedo: ed.can().redo(),
    }),
  });

  const buttons: ToolButton[] = [
    { key: "bold", label: e.bold, icon: TextBoldIcon, shortcut: "Control+B Meta+B", pressed: state.bold, run: () => editor.chain().focus().toggleBold().run() },
    { key: "italic", label: e.italic, icon: TextItalicIcon, shortcut: "Control+I Meta+I", pressed: state.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { key: "bullets", label: e.bullets, icon: LeftToRightListBulletIcon, shortcut: "Control+Shift+8 Meta+Shift+8", pressed: state.bullets, run: () => editor.chain().focus().toggleBulletList().run() },
    { key: "undo", label: e.undo, icon: ArrowTurnBackwardIcon, shortcut: "Control+Z Meta+Z", disabled: !state.canUndo, run: () => editor.chain().focus().undo().run() },
    { key: "redo", label: e.redo, icon: ArrowTurnForwardIcon, shortcut: "Control+Shift+Z Meta+Shift+Z", disabled: !state.canRedo, run: () => editor.chain().focus().redo().run() },
  ];

  return (
    <Toolbar.Root aria-label={e.toolbar} aria-controls={controls} className="flex flex-wrap items-center gap-1">
      {buttons.map((b, i) => (
        <Toolbar.Button key={b.key} asChild>
          <Button
            variant="icon"
            aria-label={b.label}
            aria-pressed={b.pressed}
            aria-keyshortcuts={b.shortcut}
            aria-disabled={b.disabled || undefined}
            onClick={() => {
              if (!b.disabled) b.run();
            }}
            className={i === 2 ? "mr-2" : ""}
          >
            <Icon icon={b.icon} size={20} />
          </Button>
        </Toolbar.Button>
      ))}
    </Toolbar.Root>
  );
}
