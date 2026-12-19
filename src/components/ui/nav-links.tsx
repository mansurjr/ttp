"use client";
// The header menu. The current page is marked (aria-current), and on phones the menu is one row that
// scrolls sideways instead of wrapping into several lines.
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

export interface NavItem {
  href: string;
  label: string;
  icon: IconSvgElement;
}

export function NavLinks({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="scroll-row -mx-4 flex w-[calc(100%+2rem)] gap-1 px-4 text-sm xl:mx-0 xl:w-auto xl:px-0">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 transition-colors ${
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
