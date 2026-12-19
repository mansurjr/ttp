"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Sticky marketing header that gains a subtle 1 px hairline only once the page scrolls. */
export function LandingHeader({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header id="top" className={`lp-head ${scrolled ? "scrolled" : ""}`}>
      {children}
    </header>
  );
}
