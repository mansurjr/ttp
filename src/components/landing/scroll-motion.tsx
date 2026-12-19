"use client";

import { useEffect } from "react";

/** Awaits Element.scrollIntoView() when it returns a Promise, falling back to scrollend + idle timer. */
function scrollIntoViewAsync(element: HTMLElement, options: ScrollIntoViewOptions): Promise<void> {
  const result: unknown = element.scrollIntoView(options);
  if (result instanceof Promise) return result;

  return new Promise((resolve) => {
    let timer = 0;
    const finish = () => {
      window.clearTimeout(timer);
      window.removeEventListener("scrollend", finish);
      window.removeEventListener("scroll", onScroll);
      resolve();
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(finish, 110);
    };
    window.addEventListener("scrollend", finish, { once: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    timer = window.setTimeout(finish, 110);
  });
}

function samePageHash(anchor: HTMLAnchorElement): string | null {
  if (anchor.target && anchor.target !== "_self") return null;
  const href = anchor.getAttribute("href");
  if (!href) return null;
  if (href.startsWith("#") && href.length > 1) return decodeURIComponent(href.slice(1));
  if (href.startsWith("/#") && href.length > 2 && window.location.pathname === "/") {
    return decodeURIComponent(href.slice(2));
  }
  return null;
}

/** Handles smooth section redirection, arrival highlight animation, and scrollspy aria-current sync on the landing page. */
export function LandingScrollMotion() {
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".lp-shell");
    if (!shell) return;

    let currentScrollId = 0;
    let clearTimer = 0;

    const triggerArrival = (target: HTMLElement) => {
      const visual = target.classList.contains("lp-faq-q")
        ? target.closest<HTMLElement>(".lp-faq-item") ?? target
        : target;
      document.querySelectorAll(".is-arriving").forEach((el) => el.classList.remove("is-arriving"));
      void visual.offsetWidth;
      visual.classList.add("is-arriving");
      window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => visual.classList.remove("is-arriving"), 950);
    };

    const onClick = async (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest("a");
      if (!anchor || !shell.contains(anchor)) return;
      const hash = samePageHash(anchor);
      if (!hash) return;
      const target = document.getElementById(hash);
      if (!target) return;

      event.preventDefault();
      const scrollId = ++currentScrollId;
      if (window.location.hash !== `#${hash}`) {
        window.history.pushState(null, "", `#${hash}`);
      }
      window.dispatchEvent(new HashChangeEvent("hashchange"));

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        target.scrollIntoView({ behavior: "auto", block: target.classList.contains("lp-faq-q") ? "center" : "start" });
        target.focus({ preventScroll: true });
        return;
      }

      await scrollIntoViewAsync(target, {
        behavior: "smooth",
        block: target.classList.contains("lp-faq-q") ? "center" : "start",
      });
      if (scrollId !== currentScrollId) return;

      target.focus({ preventScroll: true });
      triggerArrival(target);
    };

    shell.addEventListener("click", onClick);

    // Scrollspy highlights the visible section link and mirrors aria-current across all browsers.
    const navLinks = Array.from(shell.querySelectorAll<HTMLAnchorElement>(".lp-nav a[href^='#']"));
    const setActive = (id: string | null) => {
      navLinks.forEach((link) => {
        const active = id != null && link.getAttribute("href") === `#${id}`;
        link.classList.toggle("target-current", active);
        link.setAttribute("aria-current", active ? "true" : "false");
      });
    };

    let observer: IntersectionObserver | null = null;
    if (navLinks.length > 0 && typeof IntersectionObserver !== "undefined") {
      const targets = navLinks
        .map((link) => document.getElementById(link.getAttribute("href")?.slice(1) ?? ""))
        .filter((el): el is HTMLElement => el != null);
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) setActive(entry.target.id);
          }
        },
        { rootMargin: "-40% 0px -45% 0px", threshold: 0 },
      );
      targets.forEach((el) => observer?.observe(el));
    }

    const clearAtTop = () => {
      if (window.scrollY < 160) setActive(null);
    };
    window.addEventListener("scroll", clearAtTop, { passive: true });

    return () => {
      shell.removeEventListener("click", onClick);
      window.clearTimeout(clearTimer);
      window.removeEventListener("scroll", clearAtTop);
      observer?.disconnect();
    };
  }, []);

  return null;
}
