// The app's own frame: the header with the menu and the account area, around every student screen.
// The landing page at / has its own lighter frame in (marketing).
import Link from "next/link";
import { Suspense } from "react";
import { AccountArea } from "@/components/auth/account-area";
import { CampusSkyline } from "@/components/ui/campus-skyline";
import { icons } from "@/components/ui/icons";
import { NavLinks, type NavItem } from "@/components/ui/nav-links";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { t } from "@/content/en";

// Only screens that work are in the menu (spec 3.1).
const NAV: NavItem[] = [
  { href: "/dashboard", label: t.nav.home, icon: icons.home },
  { href: "/matches", label: t.nav.matches, icon: icons.matches },
  { href: "/next-move", label: t.nav.nextMove, icon: icons.nextMove },
  { href: "/universities", label: t.nav.universities, icon: icons.universities },
  { href: "/advisor", label: t.nav.advisor, icon: icons.advisor },
  { href: "/profile", label: t.nav.profile, icon: icons.profile },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="student-shell flex flex-1 flex-col">
      <header className="border-b border-line bg-card">
        {/* Phones and tablets: logo and account on top, the menu as its own sideways-scrolling row below. */}
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 lg:flex-nowrap">
          <Link href="/" className="flex min-h-11 shrink-0 items-center gap-2.5 lg:min-h-0" aria-label="TopTierPrep AI home">
            {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark (same as the favicon) */}
            <img src="/brand/toptier-mark.svg" alt="" width={34} height={34} className="rounded-[9px]" />
            <span className="font-display text-lg font-semibold tracking-tight text-navy">
              TopTierPrep <span className="text-blue">AI</span>
            </span>
          </Link>
          <NavLinks items={NAV} label={t.nav.label} className="order-last lg:order-none lg:min-w-0 lg:flex-1 lg:justify-end-safe" />
          <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
            <ThemeToggle />
            {/* Signed-out visitors see "Sign in"; signed-in users manage their account and sign out on My Profile. */}
            <Suspense fallback={null}>
              <AccountArea />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8">{children}</main>
      <CampusSkyline />
    </div>
  );
}
