"use client";
// A card that opens a details panel, built on Radix Collapsible. The header and the details can be
// Server Components: only the open/close state lives in the browser.
import { Collapsible } from "radix-ui";
import type { ReactNode } from "react";
import { Icon, icons } from "./icons";

export function ExpandableCard({ header, children, toggleLabel, className = "" }: {
  header: ReactNode;
  children: ReactNode;
  /** Accessible name of the open/close button, for example "Show details for MIT". */
  toggleLabel: string;
  className?: string;
}) {
  return (
    <Collapsible.Root className={`group/card ${className}`}>
      <div className="flex items-start gap-2 xl:items-center">
        <div className="min-w-0 flex-1">{header}</div>
        <Collapsible.Trigger
          aria-label={toggleLabel}
          className="-my-1 -mr-2.5 -ml-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-blue data-[state=open]:text-blue sm:-mr-3"
        >
          {/* The arrow flips at once when the card opens; it does not turn (user rule: no moving animations). */}
          <span className="inline-flex group-data-[state=open]/card:rotate-180">
            <Icon icon={icons.expand} size={18} />
          </span>
        </Collapsible.Trigger>
      </div>
      <Collapsible.Content className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
