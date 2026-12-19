// "Getting started" (spec F22). Code ticks each item from real data, no AI.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { Badge, Card } from "@/components/ui/ui";
import { homeText } from "@/content/home";
import type { ChecklistFacts } from "@/services/home";

const text = homeText.checklist;

export function Checklist({ facts, firstXrayHref }: { facts: ChecklistFacts; firstXrayHref: string | null }) {
  // Items 4 to 6 need the Cost X-Ray visit log, the advisor and the roadmap, so they stay open for now.
  const items: { key: keyof typeof text.items; done: boolean; href?: string }[] = [
    { key: "basics", done: facts.basics },
    { key: "tests", done: facts.tests },
    { key: "budget", done: facts.budget },
    { key: "xray", done: false, href: firstXrayHref ?? undefined },
    { key: "advisor", done: false },
    { key: "roadmap", done: false },
  ];
  const done = items.filter((item) => item.done).length;

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-navy">{text.title}</h2>
        <span className="text-sm font-medium text-blue">{text.counter(done, items.length)}</span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-off-soft"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={items.length}
        aria-valuenow={done}
        aria-label={text.title}
      >
        <div className="h-full rounded-full bg-blue" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      <ol className="mt-4 space-y-2">
        {items.map((item) => (
          <li key={item.key} className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
            <span className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${item.done ? "bg-ok text-white" : "border border-line text-transparent"}`}
              >
                <Icon icon={icons.done} size={12} />
              </span>
              {item.href && !item.done ? (
                <Link href={item.href} className="text-sm text-blue hover:underline">{text.items[item.key]}</Link>
              ) : (
                <span className={`text-sm ${item.done ? "text-muted" : "text-ink"}`}>{text.items[item.key]}</span>
              )}
            </span>
            <Badge tone={item.done ? "ok" : "off"}>{item.done ? text.done : text.todo}</Badge>
          </li>
        ))}
      </ol>
    </Card>
  );
}
