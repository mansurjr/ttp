// "This week": the few open tasks to do first, picked by code (`pickWeekPlan`). Presentational and server-friendly:
// the page loads the tasks and passes the picked items in. Color always comes with text (spec 3.2).
import Link from "next/link";
import { Icon, icons } from "@/components/ui/icons";
import { PANEL } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { advisorActionsText as t } from "@/content/advisor-actions";
import { date } from "@/lib/format";
import type { WeekPlanItem } from "@/logic/week-plan";

const REASON_TONE = { overdue: "bad", due_this_week: "warn", urgent: "bad", next_up: "info" } as const;

function dueText(item: WeekPlanItem): string {
  if (item.daysLeft === null || !item.task.dueDate) return t.week.noDate;
  return `${t.week.daysLeft(item.daysLeft)} · ${date(item.task.dueDate)}`;
}

export function WeekPlan({ items, headingId = "week-plan-title" }: { items: readonly WeekPlanItem[]; headingId?: string }) {
  return (
    <section aria-labelledby={headingId} className={PANEL}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="text-base font-semibold text-navy">{t.week.title}</h2>
        <Link href="/roadmap" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-blue hover:underline">
          {t.week.open}
          <Icon icon={icons.next} size={14} />
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{t.week.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.task.id}>
              <Link href="/roadmap" className="block min-h-11 rounded-xl bg-page px-4 py-3 hover:bg-info-soft">
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-sm font-semibold text-navy">{item.task.title}</span>
                  <Badge tone={REASON_TONE[item.reason]}>{t.week.reason[item.reason]}</Badge>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Icon icon={icons.calendar} size={14} />
                    {dueText(item)}
                  </span>
                  {item.task.universityName ? <span>{item.task.universityName}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
