"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";

const DARK_QUERY = "(prefers-color-scheme: dark)";

// The theme in use: the visitor's own choice, or else the device setting.
function activeTheme(): "light" | "dark" {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

// Re-read the theme when this or another toggle changes it, or when the device setting changes.
function subscribe(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

const nightOn = () => activeTheme() === "dark";
// The server cannot know the theme, so the pressed state is left out until the page runs in the browser.
const unknownOnServer = () => null;

/**
 * Switches between Light and Night theme at once, with a short color fade (user rule: no moving animations).
 * A toggle button: screen readers hear "Night theme" and whether it is pressed.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const night = useSyncExternalStore<boolean | null>(subscribe, nightOn, unknownOnServer);

  const toggle = useCallback(() => {
    const root = document.documentElement;
    const next = activeTheme() === "dark" ? "light" : "dark";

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
      aria-label={t.theme.night}
      aria-pressed={night ?? undefined}
      title={night === null ? t.theme.label : night ? t.theme.toLight : t.theme.toNight}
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
