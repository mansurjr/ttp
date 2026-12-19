"use client";

import { useCallback, type MouseEvent } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";

/** Switches between Light and Night theme with a circular View Transition wipe (CSS cross-fade fallback). */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const toggle = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    // Resolve active theme from explicit attribute or OS preference, then flip it.
    const chosen = root.dataset.theme;
    const current = chosen === "light" || chosen === "dark"
      ? chosen
      : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";

    // Apply theme immediately and persist to localStorage when storage is allowed.
    const commit = () => {
      root.dataset.theme = next;
      try {
        window.localStorage.setItem("ttp-theme", next);
      } catch {
        // Storage may be blocked in private browsing; live toggle still works.
      }
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      commit();
      return;
    }

    if (typeof document.startViewTransition !== "function") {
      root.classList.add("theme-transitioning");
      commit();
      window.setTimeout(() => root.classList.remove("theme-transitioning"), 320);
      return;
    }

    // Expand circular clip-path from the button click point (or center on keyboard activation).
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    const transition = document.startViewTransition(commit);
    transition.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
          { duration: 460, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.theme.label}
      title={t.theme.label}
      className={`group relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-line bg-card text-navy hover:border-blue hover:text-blue hover:shadow-[0_6px_18px_-8px_color-mix(in_oklab,var(--blue)_55%,transparent)] active:scale-95 ${className}`}
    >
      <span className="theme-icon-stack relative inline-flex size-[18px] items-center justify-center" aria-hidden="true">
        <span className="theme-icon-sun">
          <Icon icon={icons.sun} size={17} />
        </span>
        <span className="theme-icon-moon">
          <Icon icon={icons.moon} size={17} />
        </span>
      </span>
    </button>
  );
}
