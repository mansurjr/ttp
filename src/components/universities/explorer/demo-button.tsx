"use client";
// The demo button waits visibly while the demo student is created (spec 3.3: loading state).
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function DemoButton({ children, pendingText }: { children: ReactNode; pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className="w-full bg-navy px-5 py-2.5 text-sm text-white sm:w-auto">
      {pending ? pendingText : children}
    </button>
  );
}
