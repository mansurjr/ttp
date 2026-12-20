"use client";
// The error state of one app section (spec 3.3): a plain title, one sentence and "Try again". Every error.tsx
// under (app) uses it, so they all look the same and no stack trace or database text can slip through (spec 7.5).
import { Button } from "./button";
import { Icon, icons } from "./icons";
import { Panel } from "./surface";

export function SectionError({ title, text, retryLabel, onRetry }: {
  title: string;
  text: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <Panel className="mx-auto flex max-w-lg flex-col items-center gap-4 px-6 py-12 text-center">
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-warn-soft text-warn">
        <Icon icon={icons.warning} size={24} />
      </span>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold text-navy">{title}</h1>
        <p className="text-sm text-muted" role="alert">{text}</p>
      </div>
      <Button variant="primary" onClick={onRetry} className="px-6">{retryLabel}</Button>
    </Panel>
  );
}
