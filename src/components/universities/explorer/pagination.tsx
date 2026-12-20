"use client";
// Pages of 25 (spec F21). Real links, so a page can be opened in a new tab; a normal click stays in the
// transition, so the list dims while the next page loads.
import Link from "next/link";
import type { MouseEvent } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { ut } from "@/content/universities";
import { RESULTS_TITLE_ID, useExplorer } from "./provider";

const e = ut.explorer;
// 44 px tall to tap on a phone or tablet.
const PILL = "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-card px-4 py-2 text-sm font-medium lg:min-h-0";

export function Pagination({ page, pages }: { page: number; pages: number }) {
  const { filters, change, href } = useExplorer();
  if (pages <= 1) return null;

  const go = (target: number) => (event: MouseEvent<HTMLAnchorElement>) => {
    // Let the browser handle a new tab or window.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    change((current) => ({ ...current, page: target }), { toResults: true });
    // The list jumps to its top, so focus goes to its heading instead of staying on a link now off screen.
    document.getElementById(RESULTS_TITLE_ID)?.focus({ preventScroll: true });
  };

  const step = (target: number, text: string, icon: "back" | "next") => {
    const inside = icon === "back"
      ? <><Icon icon={icons.back} size={15} />{text}</>
      : <>{text}<Icon icon={icons.next} size={15} /></>;
    if (target < 1 || target > pages) {
      return <span aria-disabled="true" className={`${PILL} cursor-not-allowed text-muted opacity-50`}>{inside}</span>;
    }
    return <Link href={href({ ...filters, page: target })} onClick={go(target)} className={`${PILL} text-navy hover:border-blue/40 hover:text-blue`}>{inside}</Link>;
  };

  return (
    <nav aria-label={e.pages} className="flex items-center justify-between gap-3 pt-2">
      {step(page - 1, e.previous, "back")}
      <span className="text-sm text-muted tabular-nums">{e.page(page, pages)}</span>
      {step(page + 1, e.next, "next")}
    </nav>
  );
}
