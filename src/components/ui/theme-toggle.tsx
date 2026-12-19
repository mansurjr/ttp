"use client";

import { useCallback } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";

const STORAGE_KEY = "ttp-theme";

function activeTheme(): "light" | "dark" {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Switches between Light and Night theme, persisted in localStorage. Icons swap via CSS so SSR never mismatches. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const toggle = useCallback(() => {
    const next = activeTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage may be disabled in private mode; the live theme switch still works.
    }
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t.theme.label}
      title={t.theme.label}
      className={`inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-card text-navy hover:border-blue hover:text-blue ${className}`}
    >
      <span className="theme-icon-sun" aria-hidden="true">
        <Icon icon={icons.sun} size={17} />
      </span>
      <span className="theme-icon-moon" aria-hidden="true">
        <Icon icon={icons.moon} size={17} />
      </span>
    </button>
  );
}
