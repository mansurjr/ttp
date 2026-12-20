"use client";
// true from tablet width up (768 px): the check panel sits on the page. Below it, the panel is a bottom sheet.
// The server renders the wide layout (laptop first, spec 3.2); a phone switches right after it loads.
import { useSyncExternalStore } from "react";

const QUERY = "(min-width: 768px)";

function subscribe(change: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
}

export function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => true);
}
