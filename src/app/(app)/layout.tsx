// The app's own frame around every student screen (user request, 20 Dec 2026). On a laptop the menu is a sidebar
// on the left: logo on top, main app pages, then a horizontal divider line with profile/account, theme and sign-in
// below it. On phones and tablets the logo and account are a bar on top, and the main pages are a bottom tab bar.
// The landing page at / has its own lighter frame in (marketing).
import Link from "next/link";
import { Suspense } from "react";
import { AccountArea } from "@/components/auth/account-area";
import { BottomNav } from "@/components/ui/bottom-nav";
import { CampusSkyline } from "@/components/ui/campus-skyline";
import { icons } from "@/components/ui/icons";
import { SideNav, type NavItem } from "@/components/ui/nav-links";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { t } from "@/content/en";

// Main application pages above the divider line. "primary" pages get their own tab on a phone.
const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: t.nav.home, icon: icons.home, primary: true },
  { href: "/matches", label: t.nav.matches, icon: icons.matches, primary: true },
  { href: "/next-move", label: t.nav.nextMove, icon: icons.nextMove },
  { href: "/roadmap", label: t.nav.roadmap, icon: icons.roadmap },
  { href: "/universities", label: t.nav.universities, icon: icons.universities, primary: true },
  { href: "/studio", label: t.nav.studio, icon: icons.edit },
  { href: "/interview", label: t.nav.interview, icon: icons.interview },
  { href: "/advisor", label: t.nav.advisor, icon: icons.advisor, primary: true },
];

// Profile and account pages sit below the divider line in the sidebar (and under a divider in mobile "More").
const PROFILE_NAV: NavItem[] = [
  { href: "/profile", label: t.nav.profile, icon: icons.profile },
  { href: "/account", label: t.nav.account, icon: icons.account },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="student-shell flex flex-1 flex-col lg:flex-row">
      {/* The first Tab stop: jump past the menu (WCAG 2.4.1). Off screen until it has focus. */}
      <a
        href="#main"
        className="fixed top-3 left-4 z-[70] inline-flex min-h-11 -translate-y-[200%] items-center rounded-full bg-card px-5 text-sm font-medium text-navy shadow-lg ring-1 ring-line focus:translate-y-0"
      >
        {t.nav.skip}
      </a>
      {/* One header for both widths, so the Tab order follows what is seen: logo, pages, then divider + profile/theme/account
          down the sidebar on a laptop; logo, theme and account across the top bar on a phone, with the tab bar after the page. */}
      <header className="flex items-center gap-3 border-b border-line bg-card px-4 py-3 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:items-stretch lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-6">
        <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2.5 lg:px-2" aria-label="TopTierPrep AI home">
          {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark (same as the favicon) */}
          <img src="/brand/toptier-mark.svg" alt="" width={34} height={34} className="rounded-[9px]" />
          <span className="font-display text-lg font-semibold tracking-tight text-navy">
            TopTierPrep <span className="text-blue">AI</span>
          </span>
        </Link>
        <SideNav items={MAIN_NAV} label={t.nav.label} />
        <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2 lg:mt-auto lg:ml-0 lg:flex-col lg:items-stretch lg:gap-3 lg:border-t lg:border-line lg:pt-4">
          <SideNav items={PROFILE_NAV} label={t.nav.profileLabel} />
          <div className="flex flex-wrap items-center gap-2 lg:px-1">
            <ThemeToggle />
            <Suspense fallback={null}>
              <AccountArea />
            </Suspense>
          </div>
        </div>
      </header>
      {/* Phones: room at the end for the tab bar, so the last part of the page is never behind it. */}
      <div className="flex min-w-0 flex-1 flex-col pb-(--bottom-bar)">
        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 lg:px-8">{children}</main>
        <CampusSkyline />
      </div>
      <BottomNav items={MAIN_NAV} profileItems={PROFILE_NAV} label={t.nav.label} moreLabel={t.nav.more} />
    </div>
  );
}
