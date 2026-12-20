"use client";
// Quick lists (spec F21): one click switches a filter on or off. Our own lists from checked data, not rankings.
// Spec F21 asks the page to say how a quick list is chosen: the rule is the chip's hover text.
import type { IconSvgElement } from "@hugeicons/react";
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";
import { EXPLORER } from "@/config/settings";
import { ut } from "@/content/universities";
import type { ExplorerFilters } from "@/logic/explorer";
import { useExplorer } from "./provider";

const q = ut.explorer.quick;
const rules = ut.explorer.quickRules;

const QUICK: {
  label: string;
  icon: IconSvgElement;
  rule?: string;
  isOn: (f: ExplorerFilters) => boolean;
  toggle: (f: ExplorerFilters) => Partial<ExplorerFilters>;
}[] = [
  {
    label: q.closingSoon,
    icon: icons.closingSoon,
    rule: rules.closingSoon(EXPLORER.closingSoonDays),
    isOn: (f) => f.closingSoon,
    toggle: (f) => ({ closingSoon: !f.closingSoon }),
  },
  { label: q.bestFunding, icon: icons.funding, rule: rules.bestFunding, isOn: (f) => f.bestFunding, toggle: (f) => ({ bestFunding: !f.bestFunding }) },
  { label: q.satOptional, icon: icons.testOptional, isOn: (f) => f.satOptional, toggle: (f) => ({ satOptional: !f.satOptional }) },
];

export function QuickFilters() {
  const { filters, update } = useExplorer();
  return (
    <div role="group" aria-label={q.label} className="flex flex-wrap gap-2">
      {QUICK.map((chip) => {
        const on = chip.isOn(filters);
        return (
          <Button
            key={chip.label}
            variant="unstyled"
            aria-pressed={on}
            title={chip.rule}
            onClick={() => update(chip.toggle(filters))}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium lg:min-h-0 ${
              on ? "border-blue bg-info-soft text-blue" : "border-line bg-card text-ink hover:border-blue/40 hover:text-navy"
            }`}
          >
            <Icon icon={chip.icon} size={15} className={on ? "text-blue" : "text-muted"} />
            {chip.label}
          </Button>
        );
      })}
    </div>
  );
}
