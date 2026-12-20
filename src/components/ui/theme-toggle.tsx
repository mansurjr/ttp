"use client";

import { useId, useSyncExternalStore } from "react";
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

function switchTheme() {
  const next = activeTheme() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    window.localStorage.setItem("ttp-theme", next);
  } catch {
    // Private browsing can block storage. The selection still applies to this page.
  }
}

let activeReveal: ViewTransition | undefined;

function revealTheme(button: HTMLButtonElement) {
  if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    switchTheme();
    return;
  }

  // Use the button center for keyboard activation as well as pointer taps.
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const root = document.documentElement;
  root.style.setProperty("--theme-origin", `${x}px ${y}px`);
  root.style.setProperty("--theme-radius", `${Math.ceil(radius)}px`);
  root.classList.add("theme-reveal");

  const reveal = document.startViewTransition(switchTheme);
  activeReveal = reveal;
  // Another tap can skip a pending snapshot. Only the latest reveal owns these styles.
  void reveal.ready.catch(() => {});
  void reveal.finished.then(() => {
    if (activeReveal !== reveal) return;
    activeReveal = undefined;
    root.classList.remove("theme-reveal");
    root.style.removeProperty("--theme-origin");
    root.style.removeProperty("--theme-radius");
  });
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const night = useSyncExternalStore<boolean | null>(subscribe, nightOn, unknownOnServer);
  const maskId = useId();

  return (
    <button
      type="button"
      onClick={(event) => revealTheme(event.currentTarget)}
      aria-label={t.theme.night}
      aria-pressed={night ?? undefined}
      title={night === null ? t.theme.label : night ? t.theme.toLight : t.theme.toNight}
      // 44 px on touch screens, the compact 36 px on a laptop.
      className={`theme-toggle inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-card lg:size-9 ${className}`}
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <circle className="theme-cutout" cx="16" cy="8" r="8.5" fill="black" />
        </mask>
        <circle className="theme-disc" cx="12" cy="12" r="9.5" mask={`url(#${maskId})`} />
        <path
          className="theme-rays"
          d="M12 1v2M12 21v2M1 12h2M21 12h2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
