// The landing page's own frame: seamless sticky header with theme toggle, section links, Sign in & Build my plan.
import Link from "next/link";
import { LandingHeader } from "@/components/landing/header-chrome";
import { LandingScrollMotion } from "@/components/landing/scroll-motion";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { marketingLanding as m } from "@/content/home";
import "./landing.css";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="lp-shell">
      <LandingScrollMotion />
      <LandingHeader>
        <div className="lp-head-in">
          <Link href="/" className="lp-brand" aria-label="TopTierPrep AI home">
            {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark (same as the favicon) */}
            <img src="/brand/toptier-mark.svg" alt="" width={34} height={34} className="rounded-[9px]" />
            <span>
              TopTierPrep <b>AI</b>
            </span>
          </Link>
          <nav className="lp-nav" aria-label="Sections">
            <a href="#matches">{m.nav.matches}</a>
            <a href="#cost">{m.nav.cost}</a>
            <a href="#advisor">{m.nav.advisor}</a>
            <a href="#faq">{m.nav.faq}</a>
          </nav>
          <div className="lp-head-cta">
            <ThemeToggle />
            <Link href="/signin" className="lp-btn lp-btn-sm lp-btn-quiet lp-head-signin">
              {m.nav.signIn}
            </Link>
            <Link href="/start" className="lp-btn lp-btn-sm lp-btn-primary">
              {m.nav.buildPlan}
            </Link>
          </div>
        </div>
      </LandingHeader>

      <main className="lp-main">{children}</main>

      <footer className="lp-foot">
        <div className="lp-foot-grid">
          <div className="lp-foot-brand">
            <Link href="/" className="lp-brand">
              {/* eslint-disable-next-line @next/next/no-img-element -- the official TopTierPrep mark */}
              <img src="/brand/toptier-mark.svg" alt="" width={34} height={34} className="rounded-[9px]" />
              <span>
                TopTierPrep <b>AI</b>
              </span>
            </Link>
            <p>{m.footer.tagline}</p>
          </div>
          {m.footer.columns.map((col) => (
            <div key={col.title}>
              <h4>{col.title}</h4>
              <ul>
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="lp-foot-base">
          <span>{m.footer.copyright}</span>
          <span className="lp-slogan">{m.footer.slogan}</span>
        </div>
      </footer>
    </div>
  );
}
