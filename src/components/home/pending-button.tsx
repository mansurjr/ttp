"use client";
// A submit button that shows a waiting text while its form's Server Function runs (spec 3.3: loading state).
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

const BUTTON = "w-full rounded-lg px-5 py-3 font-semibold sm:w-auto";
const STYLES = {
  primary: `${BUTTON} bg-blue text-white hover:bg-blue/90`,
  secondary: `${BUTTON} border border-line bg-card text-navy hover:border-blue hover:text-blue`,
  quiet: `${BUTTON} border border-line bg-card text-muted hover:text-ink`,
  // A plain text button, for actions that should stay quiet on the page (Home: Sign out).
  text: "rounded-full px-2 py-1 font-medium text-muted hover:text-navy",
} as const;

export function PendingButton({ children, pendingText, variant = "primary" }: { children: ReactNode; pendingText: string; variant?: keyof typeof STYLES }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`inline-flex items-center justify-center text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-wait disabled:opacity-70 ${STYLES[variant]}`}
    >
      {pending ? pendingText : children}
    </button>
  );
}
