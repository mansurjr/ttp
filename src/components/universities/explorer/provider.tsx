"use client";
// The Explorer's filters live in the URL, so a list can be shared and the back button works. Controls call
// change(); the URL is replaced inside a transition, the server renders the new list, and while it waits the
// old list is dimmed. Controls show the new value at once (useOptimistic).
import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useMemo, useOptimistic, useRef, useTransition, type ReactNode } from "react";
import { explorerQuery, type ExplorerFilters } from "@/logic/explorer";

export const RESULTS_ID = "explorer-results";
/** The results heading: it names the list section, and focus goes there after a page change. */
export const RESULTS_TITLE_ID = "results-title";

interface ExplorerState {
  /** The filters the visitor asked for, even before the server answered. */
  filters: ExplorerFilters;
  pending: boolean;
  /** Build the next filters from the newest ones (also for paging, which keeps its page number). */
  change: (next: (current: ExplorerFilters) => ExplorerFilters, options?: { toResults?: boolean }) => void;
  /** Shortcut for change(): set some fields and go back to page 1. */
  update: (patch: Partial<ExplorerFilters>) => void;
  href: (filters: ExplorerFilters) => string;
}

const ExplorerContext = createContext<ExplorerState | null>(null);

export function useExplorer(): ExplorerState {
  const state = use(ExplorerContext);
  if (!state) throw new Error("useExplorer must be used inside <ExplorerProvider>");
  return state;
}

// A jump, not a smooth scroll (user rule: no moving animations).
function scrollToResults() {
  document.getElementById(RESULTS_ID)?.scrollIntoView({ behavior: "instant", block: "start" });
}

export function ExplorerProvider({ filters, children }: { filters: ExplorerFilters; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(filters);
  // The newest filters asked for. Two quick changes (country, then a slider) must both reach the URL,
  // even when the server has not answered the first one yet.
  const latest = useRef(filters);
  useEffect(() => {
    if (!pending) latest.current = filters; // the server answered, or the visitor used the back button
  }, [filters, pending]);

  const href = useCallback((next: ExplorerFilters) => {
    const query = explorerQuery(next);
    return query ? `${pathname}?${query}` : pathname;
  }, [pathname]);

  const change = useCallback<ExplorerState["change"]>((next, options) => {
    const value = next(latest.current);
    latest.current = value;
    if (options?.toResults) scrollToResults();
    startTransition(() => {
      setShown(value);
      router.replace(href(value), { scroll: false });
    });
  }, [href, router, setShown]);

  const update = useCallback((patch: Partial<ExplorerFilters>) => change((current) => ({ ...current, ...patch, page: 1 })), [change]);

  const value = useMemo(() => ({ filters: shown, pending, change, update, href }), [shown, pending, change, update, href]);
  return <ExplorerContext value={value}>{children}</ExplorerContext>;
}

/** The list area: dimmed and not clickable while the next list loads (spec 3.3 loading state). */
export function ResultsRegion({ children }: { children: ReactNode }) {
  const { pending } = useExplorer();
  return (
    <div
      id={RESULTS_ID}
      aria-busy={pending}
      className={`flex scroll-mt-6 flex-col gap-4 transition-opacity duration-200 ${pending ? "pointer-events-none opacity-50" : "opacity-100"}`}
    >
      {children}
    </div>
  );
}
