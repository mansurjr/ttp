import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AccountArea, AccountAreaSkeleton } from "@/components/auth/account-area";
import { icons } from "@/components/ui/icons";
import { NavLinks, type NavItem } from "@/components/ui/nav-links";
import { t } from "@/content/en";
import "./globals.css";

// The official TopTierPrep fonts (TopTierPrep front-end): Figtree for text, Bricolage Grotesque for headings.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TopTierPrep AI: universities you can enter and pay for",
  description: "Discover universities, find scholarships, and see what your family would really pay. Every fact has an official source.",
};

// Only screens that work are in the menu (spec 3.1).
const NAV: NavItem[] = [
  { href: "/dashboard", label: t.nav.home, icon: icons.home },
  { href: "/matches", label: t.nav.matches, icon: icons.matches },
  { href: "/next-move", label: t.nav.nextMove, icon: icons.nextMove },
  { href: "/universities", label: t.nav.universities, icon: icons.universities },
  { href: "/advisor", label: t.nav.advisor, icon: icons.advisor },
  { href: "/profile", label: t.nav.profile, icon: icons.profile },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${bricolage.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line bg-card">
          {/* Phones and tablets: logo and account on top, the menu as its own sideways-scrolling row below. */}
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 lg:flex-nowrap">
            <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="TopTierPrep AI home">
              {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark (same as the favicon) */}
              <img src="/brand/toptier-mark.svg" alt="" width={34} height={34} className="rounded-[9px]" />
              <span className="font-display text-lg font-semibold tracking-tight text-navy">
                TopTierPrep <span className="text-blue">AI</span>
              </span>
            </Link>
            <NavLinks items={NAV} label={t.nav.label} className="order-last lg:order-none lg:min-w-0 lg:flex-1 lg:justify-end-safe" />
            <div className="ml-auto flex shrink-0 items-center lg:ml-0">
              {/* Reads the session, so it streams in without holding back the page. */}
              <Suspense fallback={<AccountAreaSkeleton />}>
                <AccountArea />
              </Suspense>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
