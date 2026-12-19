"use client";

import { useCallback, type MouseEvent } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";

const STORAGE_KEY = "ttp-theme";

function activeTheme(): "light" | "dark" {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(next: "light" | "dark") {
  document.documentElement.dataset.theme = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage may be disabled in private mode; the live theme switch still works.
  }
}

/** Switches between Light and Night theme with a smooth circular View Transition wipe (CSS cross-fade fallback). */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const toggle = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement;
    const next = activeTheme() === "dark" ? "light" : "dark";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      applyTheme(next);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    if (typeof document.startViewTransition !== "function") {
      root.classList.add("theme-transitioning");
      applyTheme(next);
      window.setTimeout(() => root.classList.remove("theme-transitioning"), 320);
      return;
    }

    const transition = document.startViewTransition(() => {
      applyTheme(next);
    });
    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
          },
          {
            duration: 460,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Transition aborted (for example rapid double-click); the updated theme stays applied.
      });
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
