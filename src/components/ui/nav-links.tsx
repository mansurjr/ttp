"use client";
// The laptop menu: a list down the left sidebar, one page per line (user request, 20 Dec 2026).
// The current page is marked (aria-current). Phones and tablets use the bottom tab bar instead (bottom-nav.tsx).
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

export interface NavItem {
  href: string;
  label: string;
  icon: IconSvgElement;
  /** Gets its own tab in the phone bar. The other pages are under "More". */
  primary?: boolean;
}

export function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SideNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="hidden lg:block">
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isCurrent(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] ${
                  active ? "bg-info-soft font-semibold text-blue" : "font-medium text-ink hover:bg-page hover:text-blue"
                }`}
              >
                <Icon icon={item.icon} size={20} className={active ? "text-blue" : "text-muted"} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
