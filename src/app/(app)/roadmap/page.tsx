// Student Roadmap page (spec F10): view, add, edit, complete and delete saved application tasks.
import type { Metadata } from "next";
import Link from "next/link";
import { RoadmapBoard } from "@/components/roadmap/task-board";
import { Icon, icons } from "@/components/ui/icons";
import { StartPlanPrompt } from "@/components/ui/start-plan-prompt";
import { BUTTON, PageHeader } from "@/components/ui/surface";
import { roadmapText as r } from "@/content/roadmap";
import { loadRoadmap } from "@/services/roadmap";

export const metadata: Metadata = { title: r.metaTitle };

export default async function RoadmapPage() {
  const data = await loadRoadmap();
  if (!data) return <StartPlanPrompt page="home" />;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard" className={BUTTON.link}>
          <Icon icon={icons.back} size={14} />
          {r.backHome}
        </Link>
        <Link href="/advisor" className={BUTTON.secondary}>
          <Icon icon={icons.advisor} size={15} />
          {r.askAdvisor}
        </Link>
      </div>
      <PageHeader title={r.title} art="clipboard">
        <p className="text-sm text-ink">{r.lead}</p>
      </PageHeader>
      <RoadmapBoard initialTasks={data.tasks} universities={data.universities} />
    </div>
  );
}
