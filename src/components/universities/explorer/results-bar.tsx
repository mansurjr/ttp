"use client";
// Above the list: how many universities match, which filters are on (each one removable), and on a phone
// the button that opens the filters. Plus the empty state with a reset (spec 3.3).
import { Button } from "@/components/ui/button";
import { useCurrency } from "@/components/ui/display-currency";
import { Icon, icons } from "@/components/ui/icons";
import { EmptyArt } from "@/components/ui/surface";
import { ut } from "@/content/universities";
import { DEFAULT_FILTERS, activeFilterKeys, clearFilter, resetFilters, type ExplorerOptions } from "@/logic/explorer";
import { MobileFilters } from "./filter-panel";
import { filterChipLabel } from "./format";
import { RESULTS_TITLE_ID, useExplorer } from "./provider";

const e = ut.explorer;

export function ResultsBar({ total, query, page, pages, options }: {
  total: number;
  /** The search the server used for this list. */
  query: string;
  page: number;
  pages: number;
  options: ExplorerOptions;
}) {
  const { filters, change } = useExplorer();
  const currency = useCurrency();
  const active = activeFilterKeys(filters);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {/* A real space before "for", so a screen reader does not read "universityfor". The page number is for
            screen readers: Previous and Next move focus here (pagination.tsx), and the live region reads it. */}
        <div aria-live="polite">
          <h2 id={RESULTS_TITLE_ID} tabIndex={-1} className="font-display text-xl font-semibold text-navy">
            {e.results(total)}
            {query ? <>{" "}<span className="text-base font-normal text-muted">{e.resultsFor(query)}</span></> : null}
            {pages > 1 ? <span className="sr-only">{`, ${e.page(page, pages)}`}</span> : null}
          </h2>
        </div>
        <MobileFilters options={options} total={total} />
      </div>

      {active.length ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={e.filters.active}>
          {active.map((key) => {
            const text = filterChipLabel(key, filters, options, currency);
            return (
              <Button
                key={key}
                variant="unstyled"
                aria-label={e.filters.remove(text)}
                onClick={() => change((current) => clearFilter(current, key))}
                className="group inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full border border-line bg-card py-1 pr-2 pl-3 text-sm font-medium text-ink hover:border-blue/40 hover:text-navy lg:min-h-0"
              >
                {text}
                <Icon icon={icons.close} size={13} className="text-muted group-hover:text-navy" />
              </Button>
            );
          })}
          {active.some((key) => key !== "q") ? (
            <Button variant="link" onClick={() => change(resetFilters)} className="-my-3 py-3 hover:text-navy">
              {e.filters.reset}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function EmptyResults({ hasData }: { hasData: boolean }) {
  const { change } = useExplorer();
  if (!hasData) return <EmptyArt art="magnifier" title={e.empty.none} />;
  return (
    <EmptyArt
      art="magnifier"
      title={e.empty.title}
      action={
        <Button variant="primary" onClick={() => change(() => DEFAULT_FILTERS)}>
          {e.empty.reset}
        </Button>
      }
    />
  );
}
