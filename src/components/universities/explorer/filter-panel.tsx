"use client";
// The Filters panel (spec F21): a sticky card on a laptop, a bottom sheet on a phone. Both use the same
// controls. Every change goes to the URL, so the server filters the whole list (src/logic/explorer.ts).
import { useState } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { Select, type SelectOption } from "@/components/ui/select";
import { Sheet, SheetClose } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { useDebouncedCallback } from "@/components/ui/use-debounced";
import { EXPLORER } from "@/config/settings";
import { ut } from "@/content/universities";
import {
  SAT_POLICY_FILTERS, SCHOOL_TYPES, SORTS, activeFilterKeys, effectiveSort, resetFilters,
  type ExplorerFilters, type ExplorerOptions,
} from "@/logic/explorer";
import { admitValueText, majorLabel, satValueText, tuitionValueText, usd } from "./format";
import { useExplorer } from "./provider";

const f = ut.explorer.filters;
/** Radix Select needs a real value for "no filter". */
const ANY = "any";

const pick = <T extends string>(list: readonly T[], value: string): T | null => list.find((item) => item === value) ?? null;
const anyOption = (label: string): SelectOption => ({ value: ANY, label });

/** A slider that moves at once and updates the list after a short pause. */
function DebouncedSlider({ committed, toFilters, valueText, hint, ...slider }: {
  committed: number[];
  toFilters: (value: number[]) => Partial<ExplorerFilters>;
  valueText: (value: number[]) => string;
  label: string;
  min: number;
  max: number;
  step: number;
  thumbLabels: string[];
  thumbValueText: (value: number) => string;
  hint: (value: number[]) => string | undefined;
}) {
  const { update } = useExplorer();
  const [value, setValue] = useState(committed);
  // Follow the URL when it changes from outside (reset, a removed chip, the back button).
  const [seen, setSeen] = useState(committed);
  if (committed.join() !== seen.join()) {
    setSeen(committed);
    setValue(committed);
  }
  const debounced = useDebouncedCallback((next: number[]) => update(toFilters(next)), EXPLORER.debounceMs);
  return (
    <Slider
      {...slider}
      value={value}
      valueText={valueText(value)}
      hint={hint(value)}
      onChange={(next) => {
        setValue(next);
        debounced.run(next);
      }}
    />
  );
}

export function FilterControls({ options }: { options: ExplorerOptions }) {
  const { filters, update, change } = useExplorer();
  const { admitPercent: admit, sat, tuitionUsd: tuition } = EXPLORER;
  const canReset = filters.sort != null || activeFilterKeys(filters).some((key) => key !== "q");

  return (
    <div className="flex flex-col gap-5">
      <Select
        label={f.sort}
        value={effectiveSort(filters)}
        options={SORTS.map((sort) => ({ value: sort, label: ut.explorer.sorts[sort] }))}
        // Choosing the order a quick list brings anyway keeps the URL short.
        onChange={(value) => update({ sort: value === effectiveSort({ ...filters, sort: null }) ? null : pick(SORTS, value) })}
      />
      <Select
        label={f.country}
        value={filters.country ?? ANY}
        options={[anyOption(f.allCountries), ...options.countries.map((c) => ({ value: c.code, label: c.name }))]}
        onChange={(value) => update({ country: value === ANY ? null : value })}
      />
      <Select
        label={f.major}
        value={filters.major ?? ANY}
        options={[anyOption(f.anyMajor), ...options.majors.map((m) => ({ value: m, label: majorLabel(m) })).sort((a, b) => a.label.localeCompare(b.label, "en"))]}
        onChange={(value) => update({ major: value === ANY ? null : value })}
      />
      <Select
        label={f.type}
        value={filters.type ?? ANY}
        options={[anyOption(f.anyType), ...SCHOOL_TYPES.map((type) => ({ value: type, label: ut.explorer.schoolTypes[type] }))]}
        onChange={(value) => update({ type: pick(SCHOOL_TYPES, value) })}
      />
      <Select
        label={f.satPolicy}
        value={filters.satPolicy ?? ANY}
        options={[anyOption(f.anySatPolicy), ...SAT_POLICY_FILTERS.map((policy) => ({ value: policy, label: ut.explorer.satPolicies[policy] }))]}
        onChange={(value) => update({ satPolicy: pick(SAT_POLICY_FILTERS, value) })}
      />

      <div className="flex flex-col gap-6 border-t border-line pt-5">
        <DebouncedSlider
          label={f.admit}
          committed={[filters.admit.min, filters.admit.max]}
          min={admit.min}
          max={admit.max}
          step={admit.step}
          thumbLabels={[f.thumbs.admitMin, f.thumbs.admitMax]}
          thumbValueText={f.percent}
          valueText={([min, max]) => admitValueText({ ...filters, admit: { min, max } })}
          hint={([min, max]) => (min > admit.min || max < admit.max ? f.hidesUnknown : undefined)}
          toFilters={([min, max]) => ({ admit: { min, max } })}
        />
        <DebouncedSlider
          label={f.sat}
          committed={[filters.sat.min, filters.sat.max]}
          min={sat.min}
          max={sat.max}
          step={sat.step}
          thumbLabels={[f.thumbs.satMin, f.thumbs.satMax]}
          thumbValueText={(score) => String(score)}
          valueText={([min, max]) => satValueText({ ...filters, sat: { min, max } })}
          hint={([min, max]) => (min > sat.min || max < sat.max ? f.hidesUnknown : undefined)}
          toFilters={([min, max]) => ({ sat: { min, max } })}
        />
        <DebouncedSlider
          label={f.tuition}
          committed={[filters.tuitionMax ?? tuition.max]}
          min={tuition.min}
          max={tuition.max}
          step={tuition.step}
          thumbLabels={[f.thumbs.tuitionMax]}
          thumbValueText={(max) => (max >= tuition.max ? f.noLimit : usd(max))}
          valueText={([max]) => tuitionValueText(max >= tuition.max ? null : max)}
          hint={([max]) => (max < tuition.max ? f.hidesUnknownTuition : undefined)}
          toFilters={([max]) => ({ tuitionMax: max >= tuition.max ? null : max })}
        />
      </div>

      <button
        type="button"
        disabled={!canReset}
        onClick={() => change(resetFilters)}
        className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-blue hover:text-navy hover:underline"
      >
        <Icon icon={icons.resetFilters} size={15} />
        {f.reset}
      </button>
    </div>
  );
}

/** Laptop: a sticky card next to the list. */
export function DesktopFilters({ options }: { options: ExplorerOptions }) {
  return (
    <aside aria-labelledby="filters-title" className="hidden w-[300px] shrink-0 lg:sticky lg:top-6 lg:block">
      <div className="max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-2xl border border-line bg-card p-5 shadow-sm">
        <h2 id="filters-title" className="mb-4 flex items-center gap-2 font-display text-lg font-semibold text-navy">
          <Icon icon={icons.filter} size={18} className="text-muted" />
          {f.title}
        </h2>
        <FilterControls options={options} />
      </div>
    </aside>
  );
}

/** Phone: a "Filters" button that opens a bottom sheet with the same controls. */
export function MobileFilters({ options, total }: { options: ExplorerOptions; total: number }) {
  const { filters } = useExplorer();
  const count = activeFilterKeys(filters).filter((key) => key !== "q").length;
  return (
    <div className="lg:hidden">
      <Sheet
        title={f.title}
        description={f.sheetHelp}
        closeLabel={f.close}
        trigger={
          <button type="button" className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-navy hover:border-blue/40">
            <Icon icon={icons.filter} size={16} className="text-muted" />
            {f.open}
            {count ? <span className="flex size-5 items-center justify-center rounded-full bg-navy text-[11px] text-white">{count}</span> : null}
          </button>
        }
        footer={
          <SheetClose asChild>
            <button type="button" className="w-full bg-navy px-5 py-3 text-sm text-white">{f.show(total)}</button>
          </SheetClose>
        }
      >
        <FilterControls options={options} />
      </Sheet>
    </div>
  );
}
