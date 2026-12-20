"use client";
// A university's logo in a rounded tile. Order: the logo from our list, then the icon of the official
// website, then the initials. A logo that fails to load, or a tiny default icon, moves to the next one.
import { useEffect, useRef, useState } from "react";
import { initials } from "./explorer/format";

const TILE = "flex shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-line";
// Google answers a missing icon with a 16 px globe; anything this small is not a real logo.
const MIN_ICON_PX = 32;

function websiteIcon(website: string | null | undefined): string | null {
  if (!website) return null;
  try {
    const url = new URL(website);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`;
  } catch {
    return null;
  }
}

export function UniversityLogo({ logo, website, name, size = 48 }: { logo: string | null; website?: string | null; name: string; size?: number }) {
  const sources = [logo, websiteIcon(website)].filter((s): s is string => !!s);
  const [index, setIndex] = useState(0);
  const img = useRef<HTMLImageElement>(null);
  const src = sources[index];
  const next = () => setIndex((i) => i + 1);

  // An image can finish loading before React is ready to hear about it, so check it once on mount too.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth < MIN_ICON_PX) setIndex((i) => i + 1);
  }, [src]);

  if (!src) {
    return (
      <span aria-hidden="true" style={{ width: size, height: size }} className={`${TILE} bg-page font-display text-base font-semibold text-navy`}>
        {initials(name)}
      </span>
    );
  }
  // A website icon is small and often transparent, so it gets room; a logo fills the tile. Logos are made for
  // white in both themes; the initials above use the theme colors, so they stay readable at night.
  const icon = src !== logo;
  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={`${TILE} bg-white ${icon ? "p-2" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- logos come from many hosts; a plain lazy image is enough */}
      <img
        key={src}
        ref={img}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        width={size}
        height={size}
        onError={next}
        onLoad={(event) => { if (event.currentTarget.naturalWidth < MIN_ICON_PX) next(); }}
        className={`h-full w-full ${icon ? "object-contain" : "object-cover"}`}
      />
    </span>
  );
}
