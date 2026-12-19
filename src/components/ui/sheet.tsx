"use client";
// A bottom sheet for phones, built on Radix Dialog: it traps focus, closes on Escape and gives focus back
// to the button that opened it (frontend patterns: accessibility).
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { Icon, icons } from "./icons";

export function Sheet({ trigger, title, description, closeLabel, footer, children }: {
  /** The button that opens the sheet. */
  trigger: ReactNode;
  title: string;
  description: string;
  closeLabel: string;
  /** Sticky at the bottom, for example a "Show results" button wrapped in <SheetClose>. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-navy-solid/55 data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-3xl bg-card shadow-2xl outline-none data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in">
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4">
            <div>
              <Dialog.Title className="font-display text-lg font-semibold text-navy">{title}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-sm text-muted">{description}</Dialog.Description>
            </div>
            <Dialog.Close aria-label={closeLabel} className="-m-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-page hover:text-navy">
              <Icon icon={icons.close} size={18} />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          {footer ? <div className="border-t border-line px-5 py-4">{footer}</div> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const SheetClose = Dialog.Close;
