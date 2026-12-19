// The Explorer list (spec F21). A table on a laptop, cards on a phone (spec 3.2: 390 px).
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, SourceLabel } from "@/components/ui/ui";
import { ut } from "@/content/universities";
import { MATCHING_DATA_TIER } from "@/config/settings";
import { date } from "@/lib/format";
import type { ExplorerRow } from "@/services/catalog";
import type { ExplorerExtra } from "@/services/universities";
import { label, originalRange } from "./format";

const ENGLISH_TESTS: Record<string, string> = { ielts: "IELTS", toefl_ibt_2026: "TOEFL iBT", toefl_ibt_legacy: "TOEFL iBT", duolingo: "Duolingo" };

export interface ExplorerItem {
  row: ExplorerRow;
  extra: ExplorerExtra | undefined;
}

function TierBadge({ row }: { row: ExplorerRow }) {
  return row.data_tier === MATCHING_DATA_TIER
    ? <Badge tone="ok"><Icon icon={icons.verified} size={13} className="mr-1" />{ut.explorer.checkedBadge}</Badge>
    : <Badge tone="info"><Icon icon={icons.lastCycle} size={13} className="mr-1" />{ut.explorer.lastCycleBadge}</Badge>;
}

function NotConfirmed() {
  return <span className="text-muted">{ut.page.notConfirmed}</span>;
}

function Deadline({ extra }: { extra: ExplorerExtra | undefined }) {
  const d = extra?.deadline;
  if (!d) return <NotConfirmed />;
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="font-medium text-ink">{date(d.date)}</span>
      <span className="text-xs text-muted">{label(ut.rounds, d.round)}{d.yearConfirmed ? "" : `, ${ut.page.yearNotPrinted}`}</span>
      <SourceLabel source={d.source} />
    </div>
  );
}

function Tuition({ extra }: { extra: ExplorerExtra | undefined }) {
  const c = extra?.tuition;
  if (!c) return extra?.tuitionWaived ? <span className="font-medium text-ok">{ut.explorer.tuitionWaived}</span> : <NotConfirmed />;
  const frequency = c.frequency && c.frequency !== "yearly" ? ` ${label(ut.page.perFrequency, c.frequency)}` : "";
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="font-medium text-ink">{originalRange(c.amountMin, c.amountMax, c.currency)}{frequency}</span>
      <span className="text-xs text-muted">{c.academicYear ?? ut.page.yearNotStated} · {c.currency}</span>
      <SourceLabel source={c.source} />
    </div>
  );
}

function sat(row: ExplorerRow): string {
  const r = row.requirements.find((x) => x.type === "sat_total");
  if (!r) return ut.page.notConfirmed;
  const policy = label(ut.sat, r.policy);
  return r.minimum != null ? `${policy}: ${ut.explorer.orMore(Number(r.minimum))}` : policy;
}

function english(row: ExplorerRow): string {
  const r = row.requirements.find((x) => x.minimum != null && x.type in ENGLISH_TESTS);
  return r ? `${ENGLISH_TESTS[r.type]} ${Number(r.minimum)}` : ut.page.notConfirmed;
}

function funding(extra: ExplorerExtra | undefined): string {
  if (!extra?.funding) return ut.page.notConfirmed;
  return extra.funding.map((code) => label(ut.funding, code)).join(", ");
}

function NameCell({ row }: { row: ExplorerRow }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <Link href={`/universities/${row.slug}`} className="font-semibold text-navy hover:text-blue hover:underline">
        {row.name}
      </Link>
      <TierBadge row={row} />
      {row.data_tier !== MATCHING_DATA_TIER ? <span className="text-xs text-muted">{ut.explorer.bulkNote}</span> : null}
    </div>
  );
}

export function ExplorerList({ items }: { items: ExplorerItem[] }) {
  const c = ut.explorer.columns;
  return (
    <>
      {/* Laptop: one table */}
      <div className="hidden overflow-hidden rounded-xl border border-line bg-card shadow-sm lg:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-page text-xs uppercase tracking-wide text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">{c.university}</th>
              <th scope="col" className="px-4 py-3 font-medium">{c.country}</th>
              <th scope="col" className="px-4 py-3 font-medium">{c.deadline}</th>
              <th scope="col" className="px-4 py-3 font-medium">{c.tuition}</th>
              <th scope="col" className="px-4 py-3 font-medium">{c.sat}</th>
              <th scope="col" className="px-4 py-3 font-medium">{c.english}</th>
              <th scope="col" className="px-4 py-3 font-medium">{c.funding}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map(({ row, extra }) => (
              <tr key={row.id} className="align-top hover:bg-page/60">
                <td className="max-w-64 px-4 py-4"><NameCell row={row} /></td>
                <td className="px-4 py-4 text-ink">{row.country}{row.city ? <span className="block text-xs text-muted">{row.city}</span> : null}</td>
                <td className="px-4 py-4"><Deadline extra={extra} /></td>
                <td className="px-4 py-4"><Tuition extra={extra} /></td>
                <td className="px-4 py-4 text-ink">{sat(row)}</td>
                <td className="px-4 py-4 text-ink">{english(row)}</td>
                <td className="px-4 py-4 text-ink">{funding(extra)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone and tablet: cards */}
      <ul className="flex flex-col gap-3 lg:hidden">
        {items.map(({ row, extra }) => (
          <li key={row.id} className="rounded-xl border border-line bg-card p-4 shadow-sm">
            <NameCell row={row} />
            <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <Line term={c.country} value={<>{row.country}{row.city ? `, ${row.city}` : ""}</>} />
              <Line term={c.deadline} value={<Deadline extra={extra} />} />
              <Line term={c.tuition} value={<Tuition extra={extra} />} />
              <Line term={c.sat} value={sat(row)} />
              <Line term={c.english} value={english(row)} />
              <Line term={c.funding} value={funding(extra)} />
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function Line({ term, value }: { term: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{term}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}
