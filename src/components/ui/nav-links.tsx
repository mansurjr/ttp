"use client";
// The header menu. The current page is marked (aria-current). Below laptop width the menu is its own row that
// scrolls sideways instead of wrapping into several lines; on a laptop it sits between the logo and the account.
import type { IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

export interface NavItem {
  href: string;
  label: string;
  icon: IconSvgElement;
}

export function NavLinks({ items, label, className = "" }: { items: NavItem[]; label: string; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className={`scroll-row -mx-4 flex w-[calc(100%+2rem)] gap-1 px-4 text-sm lg:mx-0 lg:w-auto lg:px-0 ${className}`}>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] ${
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
