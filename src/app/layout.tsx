import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { t } from "@/content/en";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TopTierPrep AI: universities you can enter and pay for",
  description: "Discover universities, find scholarships, and see what your family would really pay. Every fact has an official source.",
};

// Only screens that work are in the menu (spec 3.1).
const NAV = [
  { href: "/dashboard", label: t.nav.home },
  { href: "/matches", label: t.nav.matches },
  { href: "/next-move", label: t.nav.nextMove },
  { href: "/universities", label: t.nav.universities },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line bg-card">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="text-lg font-semibold text-navy">
              TopTierPrep <span className="text-blue">AI</span>
            </Link>
            <nav className="flex flex-wrap gap-1 text-sm">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="rounded-md px-3 py-1.5 text-ink hover:bg-page hover:text-blue">
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-line bg-navy py-6 text-center text-xs tracking-wide text-white/80">{t.slogan}</footer>
      </body>
    </html>
  );
}
