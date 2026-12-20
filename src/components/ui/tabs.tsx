"use client";
// Accessible tabs built on Radix Tabs: arrow keys, Home/End navigation, ARIA roles and panel bindings come from Radix.
import { Tabs as RadixTabs } from "radix-ui";
import type { ReactNode } from "react";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
  ariaLabel?: string;
  content: ReactNode;
}

export function Tabs<T extends string>({
  value,
  onValueChange,
  label,
  items,
  columns = 2,
}: {
  value: T;
  onValueChange: (value: T) => void;
  label: string;
  items: readonly TabItem<T>[];
  columns?: 2 | 4;
}) {
  const grid = columns === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2";
  return (
    <RadixTabs.Root value={value} onValueChange={(next) => onValueChange(next as T)} className="space-y-4">
      <RadixTabs.List aria-label={label} className={`grid ${grid} gap-1.5 rounded-2xl bg-page p-1.5`}>
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            aria-label={item.ariaLabel}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium text-muted transition-colors duration-150 hover:text-navy data-[state=active]:bg-card data-[state=active]:text-navy data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-line"
          >
            <span className="truncate">{item.label}</span>
            {item.count != null ? (
              <span
                aria-hidden="true"
                className="inline-flex min-w-6 shrink-0 items-center justify-center rounded-full bg-card px-1.5 text-xs font-medium text-muted ring-1 ring-line"
              >
                {item.count}
              </span>
            ) : null}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value} className="rounded-xl outline-none">
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
