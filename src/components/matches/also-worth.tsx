// "Also worth a look" (spec F13 via 2.4): a good option outside the chosen countries, the Hidden Gem hint.
// These stay out of the three lists (spec 4.1), but they never disappear.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { BUTTON, Panel } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import type { StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { DeadlineLine } from "./deadline-line";
import { CardHeader, DetailsLink, LevelBadges, ScoreBlock } from "./match-card";
import { MiniXray } from "./mini-xray";
import { BlockerList } from "./not-yet-card";

export function AlsoWorthCard({ record, card, student, rateDates }: { record: UniversityRecord; card: UniversityCard; student: StudentInput; rateDates: Record<string, string> }) {
  return (
    <Panel ring="accent" className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <CardHeader record={record} student={student} />
        <ScoreBlock card={card} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Badge tone="info">{m.card.notChosen}</Badge>
        <LevelBadges card={card} />
      </div>
      {card.blockers.length ? <BlockerList card={card} record={record} /> : null}
      <MiniXray xray={card.xray} record={record} rateDates={rateDates} />
      <DeadlineLine next={card.nextDeadline} record={record} />
      <div className="mt-auto flex flex-wrap gap-3">
        <Link href="/next-move" className={BUTTON.primary}>
          {m.sections.alsoWorthLink} <Icon icon={icons.next} size={14} />
        </Link>
        <DetailsLink slug={record.university.slug} />
      </div>
    </Panel>
  );
}
