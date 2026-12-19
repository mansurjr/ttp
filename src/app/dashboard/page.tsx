// Home (spec F22). It answers one question: "What should I do now?"
// Every number comes from src/logic (matching, costs, the Opportunity Engine); this page only lays out cards.
import type { Metadata } from "next";
import { signOut } from "@/app/actions";
import { Checklist } from "@/components/home/checklist";
import { Deadlines } from "@/components/home/deadlines";
import { bestPath, checklistItems, HOME_TIME_ZONE, partOfDay, smallestGap, upcomingDeadlines } from "@/components/home/derive";
import { Hero } from "@/components/home/hero";
import { PendingButton } from "@/components/home/pending-button";
import { PlanCards } from "@/components/home/plan-cards";
import { StartDemoPrompt } from "@/components/ui/start-demo-prompt";
import { homeText as text } from "@/content/home";
import { loadHome } from "@/services/home";
import { getStudent } from "@/services/student";

export const metadata: Metadata = { title: text.metaTitle };

export default async function DashboardPage() {
  const student = await getStudent();
  if (!student) return <StartDemoPrompt page="your Home" />;

  const { items, facts, opportunities } = await loadHome(student);
  // Matches feed the plan cards (spec F22). Items come best match first.
  const matches = items.filter((i) => i.card.list === "match");
  const notYet = items.filter((i) => i.card.list === "not_yet").length;
  const gap = smallestGap(matches);
  const topHref = matches[0] ? `/universities/${matches[0].record.university.slug}` : "/matches";

  // On phones the order is: greeting, plan, checklist, deadlines, sign out. On desktop the checklist is the right column.
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <Hero part={partOfDay(HOME_TIME_ZONE)} firstName={student.firstName} isDemo={student.isDemo} className="lg:col-start-1 lg:row-start-1" />
      <PlanCards
        matches={matches.length}
        notYet={notYet}
        gap={gap}
        move={bestPath(opportunities)}
        matchHref={topHref}
        className="lg:col-start-1 lg:row-start-2"
      />
      <Checklist
        items={checklistItems(facts, gap ? `/universities/${gap.slug}` : topHref)}
        className="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start"
      />
      <Deadlines rows={upcomingDeadlines(items)} className="lg:col-start-1 lg:row-start-3" />
      {/* Kept quiet at the end of the page: the only place to end the session. */}
      <form action={signOut} className="-mt-2 lg:col-start-1 lg:row-start-4">
        <PendingButton variant="text" pendingText={text.signingOut}>{text.signOut}</PendingButton>
      </form>
    </div>
  );
}
