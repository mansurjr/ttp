"use client";
// The check panel on phones: a bottom sheet (Radix Dialog). It traps focus, closes on Escape and gives focus back
// to where it was (frontend patterns: accessibility). It only fades: nothing slides (owner rule: no moving
// animations). The "own work" line is in the sheet too, because the sheet covers the page.
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";
import { studioText, studioUi } from "@/content/studio";

export function CheckSheet({ open, onOpenChange, keepFocus, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** true = do not move focus back on close: "Show in text" moves it to the words in the editor. */
  keepFocus: () => boolean;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy-solid/55 data-[state=open]:animate-overlay-in data-[state=closed]:animate-overlay-out" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            if (keepFocus()) event.preventDefault();
          }}
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-3xl bg-card shadow-2xl outline-none data-[state=open]:animate-sheet-in data-[state=closed]:animate-sheet-out"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 pt-4 pb-3">
            <div className="min-w-0">
              <Dialog.Title className="font-display text-lg font-semibold text-navy">{studioUi.panel.title}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted">{studioText.ownWork}</Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="icon" aria-label={studioUi.panel.close} className="shrink-0 rounded-full text-muted hover:text-navy">
                <Icon icon={icons.close} size={20} />
              </Button>
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
