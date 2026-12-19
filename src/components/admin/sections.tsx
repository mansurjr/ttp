// Building blocks of the admin panel (user decision, 20 Dec 2026; not in spec v4.0). Server Components.
// Every chart has a screen-reader table next to it and an empty state; all text is 14 px or larger (user rule).
import type { ReactNode } from "react";
import { EmptyArt, SectionTitle, TILE } from "@/components/ui/surface";
import { RankedBars, type BarItem } from "./charts";

const number = (n: number) => n.toLocaleString("en-US");

/**
 * The numbers of a chart for screen readers, since the chart itself is a picture. The sr-only box is a div around
 * the table: a table ignores overflow, so on its own it would stick out and scroll the page sideways on a phone.
 */
export function ScreenReaderTable({ caption, rows }: { caption: string; rows: { key: string; label: string; value: number | string }[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}><th scope="row">{row.label}</th><td>{row.value}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A big number with its label under it. Use inside a <dl>. */
export function Tile({ label, value, note }: { label: string; value: number; note?: string | null }) {
  return (
    <div className={`${TILE} flex min-w-0 flex-col-reverse justify-end gap-1.5`}>
      <dt className="text-sm font-medium text-muted">
        {label}
        {note ? <span className="mt-0.5 block font-normal">{note}</span> : null}
      </dt>
      <dd className="font-display text-4xl font-semibold leading-none text-navy tabular-nums">{number(value)}</dd>
    </div>
  );
}

/** A titled block inside a panel: the chart when there is data, else the empty state. */
export function ChartBlock({ id, title, empty, hasData, children, table }: {
  id: string;
  title: string;
  empty: string;
  hasData: boolean;
  children: ReactNode;
  /** The same numbers for screen readers. */
  table: { key: string; label: string; value: number | string }[];
}) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <SectionTitle id={id} title={title} as="h3" />
      {hasData ? (
        <>
          <div aria-hidden="true">{children}</div>
          <ScreenReaderTable caption={title} rows={table} />
        </>
      ) : (
        <EmptyArt bare art="chart" title={empty} className={TILE} />
      )}
    </section>
  );
}

/** Ranked bars with their title, screen-reader table and empty state. */
export function RankedBlock({ id, title, empty, series, items }: { id: string; title: string; empty: string; series: string; items: BarItem[] }) {
  return (
    <ChartBlock id={id} title={title} empty={empty} hasData={items.length > 0} table={items.map((item, i) => ({ key: `${i}`, label: item.label, value: item.count }))}>
      <RankedBars items={items} series={series} />
    </ChartBlock>
  );
}

/** Every country with its counts. Long lists scroll inside the box. */
export function CountryTable({ id, caption, columns, rows }: {
  id: string;
  caption: string;
  columns: { country: string; citizens: string; residents: string };
  rows: { code: string; name: string; citizens: number; residents: number }[];
}) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
      <SectionTitle id={id} title={caption} as="h3" count={rows.length} />
      <div className="relative max-h-[32rem] overflow-y-auto rounded-xl ring-1 ring-line" role="region" aria-labelledby={id} tabIndex={0}>
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-page text-navy">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">{columns.country}</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">{columns.citizens}</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">{columns.residents}</th>
            </tr>
          </thead>
          <tbody className="text-ink">
            {rows.map((row) => (
              <tr key={row.code} className="border-t border-line">
                <th scope="row" className="px-3 py-2 font-normal">{row.name}</th>
                <td className="px-3 py-2 text-right tabular-nums">{number(row.citizens)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{number(row.residents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
