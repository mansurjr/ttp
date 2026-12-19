import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Link from "next/link";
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
const NAV = [
  { href: "/dashboard", label: t.nav.home, icon: "/icons/home.svg" },
  { href: "/matches", label: t.nav.matches, icon: "/icons/matches.svg" },
  { href: "/next-move", label: t.nav.nextMove, icon: "/icons/next-move.svg" },
  { href: "/universities", label: t.nav.universities, icon: "/icons/universities.svg" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${bricolage.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line bg-card">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex items-center gap-2" aria-label="TopTierPrep AI home">
              {/* eslint-disable-next-line @next/next/no-img-element -- small official SVG logo */}
              <img src="/brand/toptier-logo.svg" alt="TopTierPrep" width={85} height={34} />
              <span className="rounded-md bg-blue px-1.5 py-0.5 font-display text-xs font-semibold text-white">AI</span>
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-ink hover:bg-page hover:text-blue">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small official SVG icon */}
                  <img src={item.icon} alt="" width={18} height={18} aria-hidden="true" />
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-line bg-navy py-6">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- small official SVG logo */}
            <img src="/brand/toptier-logo-white.svg" alt="TopTierPrep" width={65} height={26} />
            <p className="text-center text-xs tracking-wide text-white/80">{t.slogan}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
