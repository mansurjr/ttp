"use client";
// The header menu. The current page is marked (aria-current). Below laptop width the menu is its own row that
// scrolls sideways instead of wrapping into several lines; on a laptop it sits between the logo and the account.
// In the sideways row the current item is scrolled into view, a focused item is never left off screen, and a soft
// fade at an edge shows that more items are there.
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

export interface NavItem {
  href: string;
  label: string;
  icon: IconSvgElement;
}

// Room kept between a focused item and the row's edge, wider than the edge fade.
const EDGE_ROOM = 32;
const FADE = "1.5rem";

/** Scrolls the row sideways only (never the page): centers the item, or just brings it fully into view. */
function reveal(row: HTMLElement, item: HTMLElement, center: boolean) {
  const rowBox = row.getBoundingClientRect();
  const box = item.getBoundingClientRect();
  const start = box.left - rowBox.left + row.scrollLeft;
  const end = start + box.width;
  if (center) row.scrollLeft = start - (row.clientWidth - box.width) / 2;
  else if (start - EDGE_ROOM < row.scrollLeft) row.scrollLeft = start - EDGE_ROOM;
  else if (end + EDGE_ROOM > row.scrollLeft + row.clientWidth) row.scrollLeft = end + EDGE_ROOM - row.clientWidth;
}

function fadeMask(more: { start: boolean; end: boolean }) {
  if (!more.start && !more.end) return undefined;
  const from = more.start ? `transparent, black ${FADE}` : "black";
  const to = more.end ? `black calc(100% - ${FADE}), transparent` : "black";
  return `linear-gradient(to right, ${from}, ${to})`;
}

export function NavLinks({ items, label, className = "" }: { items: NavItem[]; label: string; className?: string }) {
  const pathname = usePathname();
  const row = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ start: false, end: false });

  // The current page's item in view after every navigation.
  useEffect(() => {
    const nav = row.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && current) reveal(nav, current, true);
  }, [pathname]);

  // Which edges have more items behind them. ResizeObserver also runs once at the start.
  useEffect(() => {
    const nav = row.current;
    if (!nav) return;
    const update = () => {
      const max = nav.scrollWidth - nav.clientWidth;
      const next = { start: nav.scrollLeft > 1, end: nav.scrollLeft < max - 1 };
      setMore((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    nav.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      nav.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <nav
      ref={row}
      aria-label={label}
      onFocus={(event) => {
        if (row.current && event.target instanceof HTMLElement) reveal(row.current, event.target, false);
      }}
      style={{ maskImage: fadeMask(more) }}
      className={`scroll-row -mx-4 flex w-[calc(100%+2rem)] gap-1 px-4 text-sm lg:mx-0 lg:w-auto lg:px-0 ${className}`}
    >
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:min-h-0 ${
              active ? "bg-info-soft font-medium text-blue" : "text-ink hover:bg-page hover:text-blue"
            }`}
          >
            <Icon icon={item.icon} size={17} className={active ? "text-blue" : "text-muted"} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
