"use client";
// A section that opens smoothly, instead of the browser's <details>. The content stays in the page
// (only hidden), so nothing disappears silently and search engines and screen readers still find it.
import { Icon, icons } from "@/components/ui/icons";
import { useId, useState, type ReactNode } from "react";

export function Disclosure({ summary, children, defaultOpen = false }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="rounded-2xl border border-line bg-card shadow-sm">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left text-sm font-medium text-navy hover:bg-page"
      >
        <span>{summary}</span>
        <span
          aria-hidden="true"
          className={`text-muted transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? "rotate-180" : ""}`}
        >
          <Icon icon={icons.expand} size={16} />
        </span>
      </button>
      <div
        id={id}
        className={`grid transition-[grid-template-rows,opacity] duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
        aria-hidden={!open}
      >
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
