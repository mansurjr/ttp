// The essay list (spec 2.6 Part 1 "Essay list"): one row for each essay the student must write, grouped by
// university, from "What you must send" (spec 5.6). Each row shows its status, the words against the real limit
// and the days to the deadline. Unknown limits and deadlines say "Not confirmed" (spec 1.6 rule 2).
import Link from "next/link";
import { Icon, icons } from "@/components/ui/icons";
import type { Tone } from "@/components/ui/status";
import { Panel, Stat } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { studioText, studioUi } from "@/content/studio";
import type { EssayListGroup, EssayListRow, EssayStatus } from "@/logic/studio-list";
import { ApplicationCheckLink } from "./application-check-link";

export { NewEssayForm } from "./new-essay-form";

const l = studioUi.list;

const STATUS_TONE: Record<EssayStatus, Tone> = {
  not_started: "off",
  draft: "warn",
  checked: "info",
  final: "ok",
};

/** The address of a row: the saved essay, or a new one for the part's slot (spec 3.1 Studio addresses). */
export function essayHref(row: Pick<EssayListRow, "essayId" | "partId" | "slot">): string {
  if (row.essayId) return `/studio/essays/${row.essayId}`;
  return row.partId ? `/studio/essays/new?part=${encodeURIComponent(row.partId)}&slot=${row.slot}` : "/studio";
}

/** "Short answer 2", or the student's own name for the essay. */
export function rowName(row: Pick<EssayListRow, "title" | "kind" | "slot" | "partCount">): string {
  if (row.title) return row.title;
  return l.rowName(studioText.kinds[row.kind], row.slot, (row.partCount ?? 1) > 1);
}

export function StatusLabel({ status }: { status: EssayStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{studioText.statuses[status]}</Badge>;
}

function progressText(row: EssayListRow): string {
  if (!row.progress) return l.limitOnly(row.limit?.value ?? null, row.limit?.unit ?? null);
  return l.progress(row.progress.count, row.limit?.value ?? null, row.progress.unit);
}

function Row({ row, universityName }: { row: EssayListRow; universityName: string | null }) {
  const name = rowName(row);
  const over = row.progress && row.limit && row.progress.unit === row.limit.unit && row.progress.count > row.limit.value;
  const action = row.essayId ? l.open : l.start;
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-page px-4 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-medium text-navy">{name}</p>
        <p className="mt-0.5 text-sm text-muted">{studioText.requirement[row.requirement]}</p>
      </div>
      <StatusLabel status={row.status} />
      <p className={`text-sm ${over ? "font-semibold text-bad" : "text-ink"}`}>
        {over ? <Icon icon={icons.warning} size={16} className="mr-1" /> : null}
        {progressText(row)}
      </p>
      <Link
        href={essayHref(row)}
        aria-label={`${action}: ${name}${universityName ? `, ${universityName}` : ""}`}
        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-card px-4 text-sm font-medium text-navy hover:border-blue hover:text-blue"
      >
        {action}
        <Icon icon={icons.next} size={16} />
      </Link>
    </li>
  );
}

export function EssayGroups({ groups }: { groups: readonly EssayListGroup[] }) {
  return (
    <div className="space-y-6">
      {groups.map((group, index) => {
        const id = `studio-group-${index}`;
        const u = group.university;
        return (
          <Panel key={u?.id ?? "other"} labelledBy={id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h2 id={id} className="min-w-0 font-display text-xl font-semibold text-navy">
                {u ? (
                  <Link href={`/universities/${u.slug}`} className="hover:text-blue hover:underline" aria-label={l.universityPage(u.name)}>
                    {u.name}
                  </Link>
                ) : (
                  l.otherEssays
                )}
              </h2>
              {u ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="inline-flex items-center gap-1.5 text-sm text-ink">
                    <Icon icon={icons.calendar} size={16} />
                    {group.deadline ? studioText.deadline.daysLeft(group.deadline.daysLeft) : studioText.deadline.none}
                  </p>
                  <ApplicationCheckLink slug={u.slug} name={u.name} />
                </div>
              ) : null}
            </div>
            {group.rows.length ? (
              <ul className="space-y-2">
                {group.rows.map((row) => <Row key={row.key} row={row} universityName={u?.name ?? null} />)}
              </ul>
            ) : null}
          </Panel>
        );
      })}
    </div>
  );
}

/** Counts by status at the top of the list. Labels are 14 px or more. */
export function EssaySummary({ summary }: { summary: Record<EssayStatus, number> }) {
  const order: EssayStatus[] = ["not_started", "draft", "checked", "final"];
  return (
    <dl aria-label={l.summaryLabel} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {order.map((status) => (
        <Stat
          key={status}
          label={studioText.statuses[status]}
          value={summary[status]}
          className="rounded-2xl bg-card px-4 py-3 ring-1 ring-line/60"
        />
      ))}
    </dl>
  );
}
