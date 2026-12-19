"use client";
// A submit button that shows a waiting text while its form's Server Function runs (spec 3.3: loading state).
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

const STYLES = {
  primary: "bg-blue text-white hover:bg-blue/90",
  secondary: "border border-line bg-card text-navy hover:border-blue hover:text-blue",
  quiet: "border border-line bg-card text-muted hover:text-ink",
} as const;

export function PendingButton({ children, pendingText, variant = "primary" }: { children: ReactNode; pendingText: string; variant?: keyof typeof STYLES }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`inline-flex w-full items-center justify-center rounded-lg px-5 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-wait disabled:opacity-70 sm:w-auto ${STYLES[variant]}`}
    >
      {pending ? pendingText : children}
    </button>
  );
}
