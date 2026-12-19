// The landing page's own frame: a light header for visitors (no app menu) and a short footer.
// Students with a plan never see it: the page at / sends them to Home (/dashboard).
import Link from "next/link";
import { Suspense } from "react";
import { AccountArea, AccountAreaSkeleton } from "@/components/auth/account-area";
import { BUTTON } from "@/components/ui/surface";
import { t } from "@/content/en";

const m = t.marketing;

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="TopTierPrep AI home">
            {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark (same as the favicon) */}
            <img src="/brand/toptier-mark.svg" alt="" width={34} height={34} className="rounded-[9px]" />
            <span className="font-display text-lg font-semibold tracking-tight text-navy">
              TopTierPrep <span className="text-blue">AI</span>
            </span>
          </Link>
          <nav aria-label={m.menu} className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link href="/universities" className="hidden rounded-full px-3 py-2 text-sm font-medium text-ink hover:bg-page hover:text-blue sm:inline-flex">
              {m.universities}
            </Link>
            <Suspense fallback={<AccountAreaSkeleton />}>
              <AccountArea />
            </Suspense>
            <Link href="/start" className={`${BUTTON.primarySmall} hidden whitespace-nowrap sm:inline-flex`}>
              {m.buildPlan}
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-line bg-card">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:justify-between">
          <p>{m.footer}</p>
          <p>{m.noPromise}</p>
        </div>
      </footer>
    </>
  );
}
