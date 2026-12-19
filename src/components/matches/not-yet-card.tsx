// A "Not Yet" card (spec F5): what blocks the student, and a Score Target that turns it into a goal.
import { Panel } from "@/components/ui/surface";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import type { StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import type { Blocker } from "@/logic/matching";
import { DeadlineLine } from "./deadline-line";
import { scoreTarget, shortName, type ScoreTarget } from "./derive";
import { CardHeader, DetailsLink, LevelBadges } from "./match-card";

const testName = (test: string) => m.tests[test] ?? m.tests.english;
// IELTS bands are written with one decimal: "6.0", not "6".
const scoreText = (test: string, n: number) => (test === "ielts" ? n.toFixed(1) : String(n));

/** "You have SAT 1300." or the accepted diplomas, next to the blocker. */
function blockerDetail(blocker: Blocker, target: ScoreTarget | null): string | null {
  if (target?.have != null) return m.notYet.have(`${testName(target.test)} ${scoreText(target.test, target.have)}`);
  if (blocker.code === "diploma_not_accepted" && Array.isArray(blocker.accepted)) {
    const list = blocker.accepted.filter((d): d is string => typeof d === "string").map((d) => m.diplomas[d] ?? d);
    return m.notYet.accepted(list.join(", "));
  }
  return null;
}

function TargetBox({ target, university }: { target: ScoreTarget; university: string }) {
  const test = testName(target.test);
  return (
    <p className="mt-3 rounded-xl bg-info-soft px-4 py-3 text-sm font-semibold text-info">
      {target.target != null ? m.notYet.target(test, scoreText(target.test, target.target), university) : m.notYet.targetUnknown(test, university)}
    </p>
  );
}

/** The list of blockers with their targets. Also used by "Also worth a look". */
export function BlockerList({ card, record }: { card: UniversityCard; record: UniversityRecord }) {
  const university = shortName(record.university.name);
  return (
    <ul className="space-y-4">
      {card.blockers.map((blocker, i) => {
        const target = scoreTarget(blocker);
        const detail = blockerDetail(blocker, target);
        return (
          <li key={`${blocker.code}-${i}`}>
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="font-semibold text-bad">{t.blockers[blocker.code] ?? blocker.code}</span>
              {detail ? <span className="text-muted">{detail}</span> : null}
            </p>
            {target ? <TargetBox target={target} university={university} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

export function NotYetCard({ record, card, student }: { record: UniversityRecord; card: UniversityCard; student: StudentInput }) {
  return (
    <Panel className="flex flex-col gap-6">
      <CardHeader record={record} student={student} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <LevelBadges card={card} />
      </div>
      <div>
        <h4 className="text-sm font-semibold text-navy">{m.notYet.blockedBy}</h4>
        <div className="mt-3">
          <BlockerList card={card} record={record} />
        </div>
      </div>
      <DeadlineLine next={card.nextDeadline} record={record} />
      <div className="mt-auto">
        <DetailsLink slug={record.university.slug} />
      </div>
    </Panel>
  );
}
