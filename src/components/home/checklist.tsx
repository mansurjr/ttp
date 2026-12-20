// "Getting started" (spec F22). Code ticks each item from real data, no AI.
import Link from "next/link";
import { Art } from "@/components/ui/art";
import { Icon, icons } from "@/components/ui/icons";
import { homeText } from "@/content/home";
import type { ChecklistItem } from "./derive";

const text = homeText.checklist;

export function Checklist({ items, className = "" }: { items: ChecklistItem[]; className?: string }) {
  const done = items.filter((item) => item.done).length;

  return (
    <section aria-labelledby="home-checklist" className={`rounded-3xl border border-line bg-card p-6 shadow-sm ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Art name="clipboard" size="sm" eager className="-my-2" />
          <h2 id="home-checklist" className="font-display text-lg font-semibold text-navy">{text.title}</h2>
        </div>
        {/* A plain span cannot carry an aria-label, so screen readers get the long form as text. */}
        <span className="text-sm font-semibold text-blue">
          <span aria-hidden="true">{text.counter(done, items.length)}</span>
          <span className="sr-only">{text.counterLabel(done, items.length)}</span>
        </span>
      </div>
      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-off-soft"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={done}
        aria-label={text.title}
      >
        <div className="h-full rounded-full bg-blue transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>

      <ol className="mt-4 divide-y divide-line">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-3 py-3.5">
            <span
              aria-hidden="true"
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${item.done ? "bg-ok text-white" : "border-2 border-line"}`}
            >
              {item.done ? <Icon icon={icons.done} size={14} /> : null}
            </span>
            <span className={`min-w-0 flex-1 text-sm ${item.done ? "text-muted" : "text-ink"}`}>{text.items[item.key]}</span>
            {item.done ? (
              item.doneHref ? (
                <Link
                  href={item.doneHref}
                  className="shrink-0 text-xs font-semibold text-blue hover:underline"
                >
                  {text.manage}
                </Link>
              ) : (
                <span className="shrink-0 text-xs font-medium text-muted">{text.done}</span>
              )
            ) : item.href ? (
              <Link
                href={item.href}
                aria-label={`${text.start}: ${text.items[item.key]}`}
                className="shrink-0 bg-blue px-3.5 py-1.5 text-xs text-white"
              >
                {text.start}
              </Link>
            ) : (
              <span className="shrink-0 text-xs font-medium text-off">{text.soon}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
