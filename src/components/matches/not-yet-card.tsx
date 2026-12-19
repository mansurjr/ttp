// A "Not Yet" card (spec F5): what blocks the student, and a Score Target that turns it into a goal.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { Card } from "@/components/ui/ui";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import type { StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import type { Blocker } from "@/logic/matching";
import { DeadlineLine } from "./deadline-line";
import { scoreTarget, shortName, type ScoreTarget } from "./derive";
import { CardHeader, LevelBadges } from "./match-card";

const testName = (test: string) => m.tests[test] ?? m.tests.english;
// IELTS bands are written with one decimal: "6.0", not "6".
const scoreText = (test: string, n: number) => (test === "ielts" ? n.toFixed(1) : String(n));

function BlockerDetail({ blocker, target }: { blocker: Blocker; target: ScoreTarget | null }) {
  if (target?.have != null) return <p className="text-xs text-muted">{m.notYet.have(`${testName(target.test)} ${scoreText(target.test, target.have)}`)}</p>;
  if (blocker.code === "diploma_not_accepted" && Array.isArray(blocker.accepted)) {
    const list = blocker.accepted.filter((d): d is string => typeof d === "string").map((d) => m.diplomas[d] ?? d);
    return <p className="text-xs text-muted">{m.notYet.accepted(list.join(", "))}</p>;
  }
  return null;
}

function TargetBox({ target, university }: { target: ScoreTarget; university: string }) {
  const test = testName(target.test);
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-lg bg-info-soft px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm font-medium text-info">
        {target.target != null ? m.notYet.target(test, scoreText(target.test, target.target), university) : m.notYet.targetUnknown(test, university)}
      </p>
      <a
        href={m.prep.url}
        target="_blank"
        rel="noopener noreferrer"
        title={m.prep.note}
        className="inline-flex shrink-0 items-center justify-center rounded-md bg-blue px-3 py-1.5 text-sm font-medium text-white hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
      >
        {target.prep === "sat" ? m.prep.sat : m.prep.english} <Icon icon={icons.external} size={13} />
      </a>
    </div>
  );
}

/** The list of blockers with their targets. Also used by "Also worth a look". */
export function BlockerList({ card, record }: { card: UniversityCard; record: UniversityRecord }) {
  const university = shortName(record.university.name);
  return (
    <ul className="space-y-3">
      {card.blockers.map((blocker, i) => {
        const target = scoreTarget(blocker);
        return (
          <li key={`${blocker.code}-${i}`}>
            <p className="text-sm font-medium text-bad">{t.blockers[blocker.code] ?? blocker.code}</p>
            <BlockerDetail blocker={blocker} target={target} />
            {target ? <TargetBox target={target} university={university} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function NotYetCard({ record, card, student }: { record: UniversityRecord; card: UniversityCard; student: StudentInput }) {
  return (
    <Card className="flex flex-col gap-4">
      <CardHeader record={record} student={student} />
      <div className="flex flex-wrap items-center gap-2">
        <LevelBadges card={card} />
      </div>
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-navy">{m.notYet.blockedBy}</h4>
        <div className="mt-2">
          <BlockerList card={card} record={record} />
        </div>
      </div>
      <DeadlineLine next={card.nextDeadline} record={record} />
      <Link href={`/universities/${record.university.slug}`} className="mt-auto text-sm font-medium text-blue hover:underline">
        {m.card.details} <Icon icon={icons.next} size={14} />
      </Link>
    </Card>
  );
}
