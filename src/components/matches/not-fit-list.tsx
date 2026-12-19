// "Not a Fit" (spec F5): closed by default, but the student can open it and read every reason.
// Nothing disappears silently.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { Disclosure } from "@/components/ui/disclosure";
import { matchesText as m } from "@/content/matches";
import { t } from "@/content/en";
import { date } from "@/lib/format";
import type { UniversityCard, UniversityRecord } from "@/logic/evaluate";
import type { Blocker } from "@/logic/matching";

function extra(blocker: Blocker): string | null {
  if (blocker.code === "deadline_passed" && typeof blocker.lastDeadline === "string") return m.notFit.lastDeadline(date(blocker.lastDeadline));
  if (blocker.code === "graduation_window" && typeof blocker.allowedYears === "number") return m.notFit.allowedYears(blocker.allowedYears);
  if (blocker.code === "age" && typeof blocker.maxAge === "number") return m.notFit.maxAge(blocker.maxAge);
  return null;
}

export function NotFitList({ items }: { items: { record: UniversityRecord; card: UniversityCard }[] }) {
  if (!items.length) return <p className="text-sm text-muted">{m.notFit.empty}</p>;
  return (
    <Disclosure summary={m.notFit.show(items.length)}>
      <ul className="divide-y divide-line border-t border-line">
        {items.map(({ record, card }) => (
          <li key={record.university.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium text-ink">{record.university.name}</p>
              <p className="text-xs text-muted">{record.university.country}</p>
              <ul className="mt-2 space-y-1">
                {card.blockers.map((b, i) => (
                  <li key={`${b.code}-${i}`} className="text-sm text-bad">
                    {t.blockers[b.code] ?? b.code}
                    {extra(b) ? <span className="ml-1 text-xs text-muted">{extra(b)}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
            <Link href={`/universities/${record.university.slug}`} className="shrink-0 text-sm font-medium text-blue hover:underline">
              {m.card.details} <Icon icon={icons.next} size={14} />
            </Link>
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
