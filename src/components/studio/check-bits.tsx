"use client";
// Small parts of the check panel: one item card, its buttons and the words it points to. Student and AI text are
// shown as plain text, never as HTML (spec 7.5). Buttons use the shared Button component (44 px touch targets).
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { studioUi } from "@/content/studio";

const p = studioUi.panel;

/** The DOM id of an item card, so a mark in the editor can open it. */
export const itemDomId = (prefix: string, item: string) => `${prefix}-item-${item}`;

export interface ItemActions {
  idPrefix: string;
  openItem: string | null;
  /** Selects the item's words in the editor. */
  onShow: (item: string) => void;
  /** "This comment is wrong" (spec 2.6). null when there is no stored check to report on. */
  onReport: ((item: string) => void) | null;
  reported: ReadonlySet<string>;
}

/** One item of the check. It can take focus, so opening a mark moves the student here. */
export function ItemCard({ item, actions, children, buttons }: { item: string; actions: ItemActions; children: ReactNode; buttons?: ReactNode }) {
  const open = actions.openItem === item;
  return (
    <li
      id={itemDomId(actions.idPrefix, item)}
      tabIndex={-1}
      className={`rounded-xl p-4 text-sm leading-6 text-ink ${open ? "bg-info-soft ring-2 ring-blue-ink" : "bg-page"}`}
    >
      {children}
      {buttons ? <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">{buttons}</div> : null}
    </li>
  );
}

export function ShowButton({ item, actions, label }: { item: string; actions: ItemActions; label?: string }) {
  return (
    <Button variant="link" onClick={() => actions.onShow(item)}>
      {label ?? p.showInText}
    </Button>
  );
}

export function ReportButton({ item, actions }: { item: string; actions: ItemActions }) {
  if (!actions.onReport) return null;
  const done = actions.reported.has(item);
  if (done) return <span className="inline-flex min-h-11 items-center text-sm text-muted">{p.reported}</span>;
  const report = actions.onReport;
  return (
    <Button variant="mutedLink" onClick={() => report(item)}>
      {p.report}
    </Button>
  );
}

/** The student's own words that an item points to, in quotation marks. */
export function Quote({ text }: { text: string }) {
  return <p className="font-medium text-navy">{`“${text}”`}</p>;
}

/** A plain list of item cards with a heading. */
export function ItemList({ title, id, children }: { title?: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={title ? id : undefined} className="space-y-3">
      {title ? <h3 id={id} className="font-display text-base font-semibold text-navy">{title}</h3> : null}
      <ul className="space-y-3">{children}</ul>
    </section>
  );
}

export function Note({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "warn" | "info" }) {
  const look = { plain: "bg-page text-ink", warn: "bg-warn-soft text-ink", info: "bg-info-soft text-ink" }[tone];
  return <p className={`rounded-xl px-4 py-3 text-sm leading-6 ${look}`}>{children}</p>;
}
