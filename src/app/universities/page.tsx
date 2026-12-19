// Public University Explorer (spec F21). No login needed.
import { Icon, icons } from "@/components/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { startDemo } from "@/app/actions";
import { ExplorerList } from "@/components/universities/explorer-list";
import { PageTitle } from "@/components/ui/ui";
import { ut } from "@/content/universities";
import { searchUniversities } from "@/services/catalog";
import { getStudent } from "@/services/student";
import { EXPLORER_PAGE_SIZE, loadExplorerExtras } from "@/services/universities";

export const metadata: Metadata = {
  title: "University Explorer | TopTierPrep AI",
  description: "Search universities. Every price and deadline has an official source.",
};

// Search params come from the URL, so we never trust them (AGENTS.md: validate at the boundary).
const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);
const Params = z.object({
  q: z.preprocess(first, z.string().trim().max(100).optional()).catch(undefined),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000).optional()).catch(undefined),
});

function pageHref(q: string | undefined, page: number): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/universities?${query}` : "/universities";
}

export default async function UniversitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parsed = Params.parse(await searchParams);
  const q = parsed.q || undefined;
  const page = parsed.page ?? 1;

  const [{ rows, total }, student] = await Promise.all([
    searchUniversities({ q, page: page - 1, pageSize: EXPLORER_PAGE_SIZE }),
    getStudent(),
  ]);
  const extras = await loadExplorerExtras(rows);
  const pages = Math.max(1, Math.ceil(total / EXPLORER_PAGE_SIZE));
  const e = ut.explorer;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={e.title} subtitle={e.subtitle} />

      <form action="/universities" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="explorer-q" className="sr-only">{e.searchLabel}</label>
        <input
          id="explorer-q"
          name="q"
          type="search"
          defaultValue={q ?? ""}
          placeholder={e.searchPlaceholder}
          maxLength={100}
          className="w-full rounded-lg border border-line bg-card px-4 py-2.5 text-sm text-ink shadow-sm outline-none focus:border-blue focus:ring-2 focus:ring-blue/20"
        />
        <div className="flex gap-2">
          <button type="submit" className="rounded-lg bg-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue">
            {e.searchButton}
          </button>
          {q ? (
            <Link href="/universities" className="rounded-lg border border-line bg-card px-4 py-2.5 text-sm text-ink hover:text-blue">
              {e.clear}
            </Link>
          ) : null}
        </div>
      </form>

      <p className="text-sm text-muted" aria-live="polite">{q ? e.resultsFor(total, q) : e.results(total)}</p>

      {rows.length ? (
        <ExplorerList items={rows.map((row) => ({ row, extra: extras[row.id] }))} />
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-card p-8 text-center text-sm text-muted">
          {q || page > 1 ? e.empty : e.emptyAll}
        </div>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
          {page > 1 ? (
            <Link href={pageHref(q, page - 1)} className="rounded-lg border border-line bg-card px-4 py-2 text-ink hover:text-blue"><Icon icon={icons.back} size={14} className="mr-1" />{e.previous}</Link>
          ) : <span />}
          <span className="text-muted">{e.page(Math.min(page, pages), pages)}</span>
          {page < pages ? (
            <Link href={pageHref(q, page + 1)} className="rounded-lg border border-line bg-card px-4 py-2 text-ink hover:text-blue">{e.next} <Icon icon={icons.next} size={14} className="ml-1" /></Link>
          ) : <span />}
        </nav>
      ) : null}

      <div className="flex flex-col items-start gap-3 rounded-xl border border-line bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink">{e.rankNote}</p>
        {student ? (
          <Link href="/matches" className="shrink-0 rounded-lg bg-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-blue/90">{e.ctaLoggedIn}</Link>
        ) : (
          <form action={startDemo}>
            <button type="submit" className="shrink-0 rounded-lg bg-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-blue/90">{e.cta}</button>
          </form>
        )}
      </div>
    </div>
  );
}
