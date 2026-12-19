// Public University Explorer (spec F21). No login needed. The server filters, sorts and pages the whole list
// with pure code (src/logic/explorer.ts); the filter controls only change the URL.
import type { Metadata } from "next";
import { DesktopFilters } from "@/components/universities/explorer/filter-panel";
import { FitBanner } from "@/components/universities/explorer/fit-banner";
import { Pagination } from "@/components/universities/explorer/pagination";
import { ExplorerProvider, ResultsRegion } from "@/components/universities/explorer/provider";
import { QuickFilters } from "@/components/universities/explorer/quick-filters";
import { ResultRow } from "@/components/universities/explorer/result-row";
import { EmptyResults, ResultsBar } from "@/components/universities/explorer/results-bar";
import { SearchBar } from "@/components/universities/explorer/search-bar";
import { Icon, icons } from "@/components/ui/icons";
import { EXPLORER } from "@/config/settings";
import { ut } from "@/content/universities";
import { applyFilters, effectiveSort, paginate, sortItems, withKnownOptions } from "@/logic/explorer";
import { parseFilters } from "@/logic/explorer-params";
import { getExplorerIndex, sourcesFor } from "@/services/explorer";
import { getStudent, todayIso } from "@/services/student";

export const metadata: Metadata = {
  title: "Universities | TopTierPrep AI",
  description: "Search universities. Every price and deadline has an official source.",
};

const e = ut.explorer;

export default async function UniversitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, index, student] = await Promise.all([searchParams, getExplorerIndex(), getStudent()]);
  // A country or major the data does not have is dropped like any other bad value.
  const filters = withKnownOptions(parseFilters(params), index.options);
  const sort = effectiveSort(filters);

  const matching = sortItems(applyFilters(index.items, filters, todayIso(), ut.majors), sort, filters.q);
  const page = paginate(matching, filters.page, EXPLORER.pageSize);
  const sources = sourcesFor(index, page.items);
  // Spec F21: the page says how a quick list is chosen and ordered. "Best funding" is an order, so its
  // rule shows whenever the list is in that order, also when it was picked in the Sort menu.
  const rules = [
    filters.closingSoon ? e.quickRules.closingSoon(EXPLORER.closingSoonDays) : null,
    sort === "funding" ? e.quickRules.bestFunding : null,
  ].filter((rule): rule is string => !!rule);

  return (
    // A page number past the end shows the last page, and the controls know it.
    <ExplorerProvider filters={{ ...filters, page: page.page }}>
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-info-soft text-blue">
              <Icon icon={icons.universities} size={22} />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold text-navy sm:text-3xl">{e.title}</h1>
              <p className="text-sm text-muted">{e.subtitle}</p>
            </div>
          </div>
          <SearchBar />
          <QuickFilters />
        </header>

        <FitBanner hasStudent={!!student} />

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <section aria-labelledby="results-title" className="min-w-0 flex-1">
            <ResultsRegion>
              <ResultsBar total={page.total} query={filters.q} options={index.options} />
              {rules.length ? (
                <div className="flex flex-col gap-1 rounded-xl bg-card px-4 py-3 text-xs text-muted ring-1 ring-line">
                  {rules.map((rule) => <p key={rule}>{rule}</p>)}
                </div>
              ) : null}
              {page.items.length ? (
                <ul className="flex flex-col gap-3">
                  {page.items.map((item) => <ResultRow key={item.id} item={item} sources={sources} rates={index.rates} rateDates={index.rateDates} />)}
                </ul>
              ) : (
                <EmptyResults hasData={index.items.length > 0} />
              )}
              <Pagination page={page.page} pages={page.pages} />
              <p className="text-center text-xs text-muted">{e.rankNote}</p>
            </ResultsRegion>
          </section>
          <DesktopFilters options={index.options} />
        </div>
      </div>
    </ExplorerProvider>
  );
}
