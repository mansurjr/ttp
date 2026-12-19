"use client";
// A section that opens with a short fade, instead of the browser's <details>. Nothing slides or turns (user rule:
// no moving animations): the height changes at once and the arrow flips at once. The content stays in the page
// (only hidden), so nothing disappears silently and search engines still find it.
// plain: a quiet "Show all" toggle inside a panel, with no card around it.
import { Icon, icons } from "@/components/ui/icons";
import { useId, useState, type ReactNode } from "react";

export function Disclosure({ summary, children, defaultOpen = false, plain = false }: {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  plain?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={plain ? "" : "rounded-2xl border border-line bg-card shadow-sm"}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={
          plain
            ? "-my-2 inline-flex items-center gap-1.5 rounded-full py-3 text-sm font-medium text-blue hover:underline"
            : "flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left text-sm font-medium text-navy hover:bg-page"
        }
      >
        <span>{summary}</span>
        <span
          aria-hidden="true"
          className={`inline-flex ${plain ? "" : "text-muted"} ${open ? "rotate-180" : ""}`}
        >
          <Icon icon={icons.expand} size={16} />
        </span>
      </button>
      {/* inert, not only aria-hidden: links inside a closed section must not be reachable with Tab. */}
      <div
        id={id}
        className={`grid transition-opacity duration-200 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
        inert={!open}
      >
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
