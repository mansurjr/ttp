"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, icons } from "@/components/ui/icons";

export interface FamilyChip {
  id: string;
  label: string;
  active: boolean;
  detail: string;
  linkLabel: string;
  linkHref: string;
}

/** Interactive language status pills in the "For families" section on the landing page. */
export function FamilyLanguages({ chips }: { chips: readonly FamilyChip[] }) {
  const initial = chips.find((chip) => chip.active)?.id ?? chips[0]?.id ?? "";
  const [selectedId, setSelectedId] = useState(initial);
  const selected = chips.find((chip) => chip.id === selectedId) ?? chips[0];

  if (!selected) return null;

  return (
    <div className="lp-family-lang">
      <div className="lp-chips" role="group" aria-label="Language availability">
        {chips.map((chip) => {
          const isSelected = chip.id === selected.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedId(chip.id)}
              className={`lp-chip ${isSelected ? "lp-chip-on" : ""}`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
      <div key={selected.id} className="lp-chip-note animate-fade-in" role="status" aria-live="polite">
        <p>{selected.detail}</p>
        <Link href={selected.linkHref} className="lp-chip-link">
          {selected.linkLabel}
          <Icon icon={icons.next} size={14} />
        </Link>
      </div>
    </div>
  );
}
