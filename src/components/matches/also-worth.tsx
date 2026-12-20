// "Also worth a look" (spec F13 via 2.4): a good option outside the chosen countries, the Hidden Gem hint.
// These stay out of the three lists (spec 4.1), but they never disappear.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { BUTTON, Panel } from "@/components/ui/surface";
import { matchesText as m } from "@/content/matches";
import type { DisplayCurrency } from "@/lib/format";
import type { StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { DeadlineLine } from "./deadline-line";
import { CardHeader, DetailsLink, LevelBadge, ScoreBlock } from "./match-card";
import { MiniXray } from "./mini-xray";
import { BlockerList } from "./not-yet-card";

export function AlsoWorthCard({ record, card, student, currency }: { record: UniversityRecord; card: UniversityCard; student: StudentInput; currency: DisplayCurrency }) {
  return (
    <Panel ring="accent" className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <CardHeader record={record} student={student} />
        <ScoreBlock card={card} />
      </div>
      <div>
        <LevelBadge card={card} />
      </div>
      {card.blockers.length ? <BlockerList card={card} record={record} /> : null}
      <MiniXray xray={card.xray} currency={currency} />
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
