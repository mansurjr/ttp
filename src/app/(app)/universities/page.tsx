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
import { PageHeader } from "@/components/ui/surface";
import { CurrencyProvider } from "@/components/ui/display-currency";
import { currencyFor } from "@/lib/format";
import { EXPLORER } from "@/config/settings";
import { ut } from "@/content/universities";
import { applyFilters, effectiveSort, paginate, sortItems, withKnownOptions } from "@/logic/explorer";
import { parseFilters } from "@/logic/explorer-params";
import { getExplorerIndex } from "@/services/explorer";
import { getAccount } from "@/lib/supabase/account";
import { loadBudgetCurrency, todayIso } from "@/services/student";

export const metadata: Metadata = {
  title: "Universities | TopTierPrep AI",
  description: "Search universities by cost, deadline and test policy.",
};

export default async function UniversitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = getAccount();
  const [params, index, account, code] = await Promise.all([searchParams, getExplorerIndex(), viewer, viewer.then(loadBudgetCurrency)]);
  const currency = currencyFor(code, index.rates, index.rateDates);
  // A country or major the data does not have is dropped like any other bad value.
  const filters = withKnownOptions(parseFilters(params), index.options);
  const sort = effectiveSort(filters);

  const matching = sortItems(applyFilters(index.items, filters, todayIso(), ut.majors), sort, filters.q);
  const page = paginate(matching, filters.page, EXPLORER.pageSize);

  const content = (
    // A page number past the end shows the last page, and the controls know it.
    <ExplorerProvider filters={{ ...filters, page: page.page }}>
      <div className="flex flex-col gap-6">
        <PageHeader title={ut.explorer.title} art="globe">
          <div className="flex w-full flex-col gap-3">
            <SearchBar />
            <QuickFilters />
          </div>
        </PageHeader>

        {/* Only for visitors: anyone with a session (a guest plan or an account) does not see it. */}
        {account ? null : <FitBanner />}

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <section aria-labelledby="results-title" className="min-w-0 flex-1">
            <ResultsRegion>
              <ResultsBar total={page.total} query={filters.q} page={page.page} pages={page.pages} options={index.options} />
              {page.items.length ? (
                <ul className="flex flex-col gap-3">
                  {page.items.map((item) => <ResultRow key={item.id} item={item} currency={currency} rates={index.rates} rateDates={index.rateDates} />)}
                </ul>
              ) : (
                <EmptyResults hasData={index.items.length > 0} />
              )}
              <Pagination page={page.page} pages={page.pages} />
            </ResultsRegion>
          </section>
          <DesktopFilters options={index.options} />
        </div>
      </div>
    </ExplorerProvider>
  );
  return <CurrencyProvider currency={currency}>{content}</CurrencyProvider>;
}
