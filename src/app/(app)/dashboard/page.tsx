// Home (spec F22). It answers one question: "What should I do now?"
// Every number comes from src/logic (matching, costs, the Opportunity Engine); this page only lays out cards.
import type { Metadata } from "next";
import Link from "next/link";
import { Checklist } from "@/components/home/checklist";
import { Deadlines } from "@/components/home/deadlines";
import { bestPath, checklistItems, partOfDay, smallestGap, upcomingDeadlines } from "@/components/home/derive";
import { Hero } from "@/components/home/hero";
import { PlanCards } from "@/components/home/plan-cards";
import { Icon, icons } from "@/components/ui/icons";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { BUTTON, Panel } from "@/components/ui/surface";
import { homeText as text } from "@/content/home";
import { date } from "@/lib/format";
import { isRequestedMatch } from "@/logic/evaluate";
import { loadHome } from "@/services/home";
import { getStudent } from "@/services/student";

export const metadata: Metadata = { title: text.metaTitle };

export default async function DashboardPage() {
  const student = await getStudent();
  if (!student) return <StartPlanPrompt page="home" />;

  const { items, facts, opportunities, tasks, currency } = await loadHome(student);
  // Matches feed the plan cards (spec F22). Unrelated alternative majors stay out of the requested-major count.
  const requestedItems = items.filter((i) => !i.card.programMatch.isAlternative);
  const matches = items.filter((i) => isRequestedMatch(i.card));
  const notYet = requestedItems.filter((i) => i.card.list === "not_yet").length;
  const gap = smallestGap(matches);
  const topHref = matches[0] ? `/universities/${matches[0].record.university.slug}` : "/matches";
  const openTasks = tasks.filter((item) => item.status !== "done");

  // On phones the order is: greeting, plan, checklist, deadlines, roadmap. On desktop the checklist is the right column.
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <Hero part={partOfDay(student.timeZone)} firstName={student.firstName} isDemo={student.isDemo} className="lg:col-start-1 lg:row-start-1" />
      <PlanCards
        currency={currency}
        matches={matches.length}
        notYet={notYet}
        gap={gap}
        move={bestPath(opportunities)}
        matchHref={topHref}
        className="lg:col-start-1 lg:row-start-2"
      />
      <Checklist
        items={checklistItems(facts, gap ? `/universities/${gap.slug}` : topHref)}
        className="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:self-start"
      />
      <Deadlines rows={upcomingDeadlines(requestedItems)} className="lg:col-start-1 lg:row-start-3" />
      <Panel labelledBy="home-roadmap" className="space-y-4 lg:col-start-1 lg:row-start-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="home-roadmap" className="font-display text-xl font-semibold text-navy">{text.roadmap.title}</h2>
            {facts.roadmapTasks > 0 ? (
              <p className="mt-0.5 text-sm text-muted">{text.roadmap.openCount(openTasks.length, facts.roadmapTasks)}</p>
            ) : null}
          </div>
          <Link href="/roadmap" className={BUTTON.secondary}>
            {text.roadmap.manage} <Icon icon={icons.next} size={14} />
          </Link>
        </div>
        {openTasks.length ? (
          <ul className="divide-y divide-line">
            {openTasks.slice(0, 5).map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="font-medium text-ink">{task.title}</span>
                {task.dueDate ? (
                  <span className="text-xs font-medium text-muted">
                    {text.roadmap.due} {date(task.dueDate)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{text.roadmap.empty}</p>
        )}
      </Panel>
    </div>
  );
}
