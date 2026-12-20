"use client";
// Phones and tablets: the main pages as a tab bar fixed to the bottom of the screen (user request, 20 Dec 2026).
// Pages marked primary get a tab each; "More" opens a short list with the rest, right above the bar.
// The list closes after a page is picked, on a tap outside it and on Escape. It just appears: nothing slides.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icon, icons } from "./icons";
import { isCurrent, type NavItem } from "./nav-links";

const TAB = "flex h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[13px] leading-none";

function TabFace({ item, active }: { item: Pick<NavItem, "icon" | "label">; active: boolean }) {
  return (
    <>
      <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? "bg-info-soft" : ""}`}>
        <Icon icon={item.icon} size={22} className={active ? "text-blue" : "text-muted"} />
      </span>
      <span className="max-w-full truncate">{item.label}</span>
    </>
  );
}

export function BottomNav({ items, profileItems = [], label, moreLabel }: {
  items: NavItem[];
  profileItems?: NavItem[];
  label: string;
  moreLabel: string;
}) {
  const pathname = usePathname();
  // The page the list was opened on: going to another page closes it without an extra render.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const bar = useRef<HTMLElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const tabs = items.filter((item) => item.primary);
  const rest = items.filter((item) => !item.primary);
  const moreItems = [...rest, ...profileItems];
  const restCurrent = moreItems.some((item) => isCurrent(pathname, item.href));

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenOn(null);
      moreButton.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (bar.current && event.target instanceof Node && !bar.current.contains(event.target)) setOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <nav
      ref={bar}
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-8px_24px_-16px_color-mix(in_oklab,var(--navy)_30%,transparent)] [--focus-offset:-3px] lg:hidden"
    >
      <ul className={`mx-auto grid max-w-xl ${moreItems.length > 0 ? "grid-cols-5" : "grid-cols-4"}`}>
        {tabs.map((item) => {
          const active = isCurrent(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`${TAB} ${active ? "font-semibold text-blue" : "font-medium text-muted hover:text-ink"}`}
              >
                <TabFace item={item} active={active} />
              </Link>
            </li>
          );
        })}
        {moreItems.length > 0 ? (
          <li>
            <button
              ref={moreButton}
              type="button"
              aria-expanded={open}
              aria-controls={open ? listId : undefined}
              onClick={() => setOpenOn(open ? null : pathname)}
              className={`${TAB} cursor-pointer ${restCurrent || open ? "font-semibold text-blue" : "font-medium text-muted hover:text-ink"}`}
            >
              <TabFace item={{ icon: icons.more, label: moreLabel }} active={restCurrent || open} />
            </button>
          </li>
        ) : null}
      </ul>
      {/* After the tabs in the page, so Tab goes from "More" straight into the list; drawn above the bar. */}
      {open ? (
        <ul
          id={listId}
          className="absolute inset-x-3 bottom-full mx-auto mb-2 flex max-w-md flex-col gap-1 rounded-2xl border border-line bg-card p-2 shadow-xl [--focus-offset:2px]"
        >
          {rest.map((item) => {
            const active = isCurrent(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpenOn(null)}
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] ${
                    active ? "bg-info-soft font-semibold text-blue" : "font-medium text-ink hover:bg-page hover:text-blue"
                  }`}
                >
                  <Icon icon={item.icon} size={20} className={active ? "text-blue" : "text-muted"} />
                  {item.label}
                </Link>
              </li>
            );
          })}
          {profileItems.length > 0 ? (
            <li aria-hidden="true" className="my-1 border-t border-line" />
          ) : null}
          {profileItems.map((item) => {
            const active = isCurrent(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpenOn(null)}
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] ${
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
      ) : null}
    </nav>
  );
}
