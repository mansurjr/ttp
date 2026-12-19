"use client";
// Above the list: how many universities match, which filters are on (each one removable), and on a phone
// the button that opens the filters. Plus the empty state with a reset (spec 3.3).
import { Icon, icons } from "@/components/ui/icons";
import { ut } from "@/content/universities";
import { DEFAULT_FILTERS, activeFilterKeys, clearFilter, resetFilters, type ExplorerOptions } from "@/logic/explorer";
import { MobileFilters } from "./filter-panel";
import { filterChipLabel } from "./format";
import { useExplorer } from "./provider";

const e = ut.explorer;

export function ResultsBar({ total, query, options }: {
  total: number;
  /** The search the server used for this list. */
  query: string;
  options: ExplorerOptions;
}) {
  const { filters, change } = useExplorer();
  const active = activeFilterKeys(filters);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div aria-live="polite">
          <h2 id="results-title" className="font-display text-xl font-semibold text-navy">
            {e.results(total)}
            {query ? <span className="ml-1.5 text-base font-normal text-muted">{e.resultsFor(query)}</span> : null}
          </h2>
        </div>
        <MobileFilters options={options} total={total} />
      </div>

      {active.length ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={e.filters.active}>
          {active.map((key) => {
            const text = filterChipLabel(key, filters, options);
            return (
              <button
                key={key}
                type="button"
                aria-label={e.filters.remove(text)}
                onClick={() => change((current) => clearFilter(current, key))}
                className="group inline-flex items-center gap-1 rounded-full border border-line bg-card py-1 pr-2 pl-3 text-xs font-medium text-ink hover:border-blue/40 hover:text-navy"
              >
                {text}
                <Icon icon={icons.close} size={13} className="text-muted group-hover:text-navy" />
              </button>
            );
          })}
          {active.some((key) => key !== "q") ? (
            <button type="button" onClick={() => change(resetFilters)} className="text-xs font-medium text-blue hover:text-navy hover:underline">
              {e.filters.reset}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function EmptyResults({ hasData }: { hasData: boolean }) {
  const { change } = useExplorer();
  if (!hasData) {
    return <p className="rounded-2xl border border-dashed border-line bg-card p-10 text-center text-sm text-muted">{e.empty.none}</p>;
  }
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-card px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-off-soft text-muted">
        <Icon icon={icons.search} size={22} />
      </span>
      <h3 className="font-display text-lg font-semibold text-navy">{e.empty.title}</h3>
      <p className="text-sm text-muted">{e.empty.text}</p>
      <button type="button" onClick={() => change(() => DEFAULT_FILTERS)} className="mt-1 bg-navy px-5 py-2.5 text-sm text-white">
        {e.empty.reset}
      </button>
    </div>
  );
}
