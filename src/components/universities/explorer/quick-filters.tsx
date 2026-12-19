"use client";
// Quick lists (spec F21): one click switches a filter on or off. Our own lists from checked data, not rankings.
import type { IconSvgElement } from "@hugeicons/react";
import { Icon, icons } from "@/components/ui/icons";
import { ut } from "@/content/universities";
import type { ExplorerFilters } from "@/logic/explorer";
import { useExplorer } from "./provider";

const q = ut.explorer.quick;

const QUICK: { label: string; icon: IconSvgElement; isOn: (f: ExplorerFilters) => boolean; toggle: (f: ExplorerFilters) => Partial<ExplorerFilters> }[] = [
  { label: q.closingSoon, icon: icons.closingSoon, isOn: (f) => f.closingSoon, toggle: (f) => ({ closingSoon: !f.closingSoon }) },
  { label: q.bestFunding, icon: icons.funding, isOn: (f) => f.bestFunding, toggle: (f) => ({ bestFunding: !f.bestFunding }) },
  { label: q.satOptional, icon: icons.testOptional, isOn: (f) => f.satPolicy === "optional", toggle: (f) => ({ satPolicy: f.satPolicy === "optional" ? null : "optional" }) },
];

export function QuickFilters() {
  const { filters, update } = useExplorer();
  return (
    <div role="group" aria-label={q.label} className="flex flex-wrap gap-2">
      {QUICK.map((chip) => {
        const on = chip.isOn(filters);
        return (
          <button
            key={chip.label}
            type="button"
            aria-pressed={on}
            onClick={() => update(chip.toggle(filters))}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              on ? "border-blue bg-info-soft text-blue" : "border-line bg-card text-ink hover:border-blue/40 hover:text-navy"
            }`}
          >
            <Icon icon={chip.icon} size={15} className={on ? "text-blue" : "text-muted"} />
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
