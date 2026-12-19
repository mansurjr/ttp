"use client";

import { useCallback } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";

/** Switches between Light and Night theme at once, with a short color fade (user rule: no moving animations). */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const toggle = useCallback(() => {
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
    root.classList.add("theme-transitioning");
    commit();
    window.setTimeout(() => root.classList.remove("theme-transitioning"), 220);
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.theme.label}
      title={t.theme.label}
      // 44 px on touch screens, the compact 36 px on a laptop.
      className={`group relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-line bg-card text-navy hover:border-blue hover:text-blue hover:shadow-[0_6px_18px_-8px_color-mix(in_oklab,var(--blue)_55%,transparent)] lg:size-9 ${className}`}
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
