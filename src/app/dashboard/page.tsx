// Home (spec F22). It answers one question: "What should I do now?"
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { signOut } from "@/app/actions";
import { Checklist } from "@/components/home/checklist";
import { Countdown, nearestDeadline } from "@/components/home/countdown";
import { PendingButton } from "@/components/home/pending-button";
import { Summary } from "@/components/home/summary";
import { TopMatches } from "@/components/home/top-matches";
import { homeText as text } from "@/content/home";
import { loadChecklistFacts } from "@/services/home";
import { StartDemoPrompt } from "@/components/ui/start-demo-prompt";
import { evaluateAll, getStudent } from "@/services/student";

/** Number of small match cards on Home (spec F22: "Top 3 matches"). */
const TOP_MATCHES = 3;

export default async function DashboardPage() {
  const student = await getStudent();
  if (!student) return <StartDemoPrompt page="your Home" />;

  const [{ items }, facts] = await Promise.all([evaluateAll(student.input), loadChecklistFacts(student)]);
  // Only the Matches list feeds Home (spec F22). Items come best match first.
  const matches = items.filter((i) => i.card.list === "match");
  const top = matches.slice(0, TOP_MATCHES);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-navy">{text.hello(student.firstName)}</h1>
          <p className="mt-1 text-sm text-muted">{text.question}</p>
          {student.isDemo ? <p className="mt-1 text-xs text-muted">{text.demoNote}</p> : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Link
            href="/matches"
            className="inline-flex items-center justify-center rounded-lg bg-blue px-5 py-3 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
          >
            {text.continueButton} <Icon icon={icons.next} size={14} />
          </Link>
          <form action={signOut}>
            <PendingButton pendingText={text.signOut} variant="quiet">{text.signOut}</PendingButton>
          </form>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Checklist facts={facts} firstXrayHref={top[0] ? `/universities/${top[0].record.university.slug}` : null} />
        <div className="space-y-6">
          <Countdown item={nearestDeadline(matches)} />
          <Summary items={items} />
        </div>
      </div>

      <TopMatches items={top} />
    </div>
  );
}
