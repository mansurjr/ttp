"use client";
// Search by university name or major (spec F21). Uses shared SearchField component.
import { useState } from "react";
import { SearchField } from "@/components/ui/field";
import { useDebouncedCallback } from "@/components/ui/use-debounced";
import { EXPLORER } from "@/config/settings";
import { ut } from "@/content/universities";
import { useExplorer } from "./provider";

const e = ut.explorer;

export function SearchBar() {
  const { filters, update } = useExplorer();
  const [text, setText] = useState(filters.q);
  // Follow the URL when it changes from outside (reset, back button), not while the visitor types.
  const [seen, setSeen] = useState(filters.q);
  if (filters.q !== seen) {
    setSeen(filters.q);
    setText(filters.q);
  }

  const search = (value: string) => {
    const q = value.trim();
    if (q !== filters.q) update({ q });
  };
  const debounced = useDebouncedCallback(search, EXPLORER.debounceMs);

  return (
    <form
      role="search"
      action="/universities"
      onSubmit={(event) => {
        event.preventDefault();
        debounced.cancel();
        search(text);
      }}
    >
      <SearchField
        id="explorer-q"
        name="q"
        label={e.searchLabel}
        value={text}
        onChange={(next) => {
          setText(next);
          debounced.run(next);
        }}
        onClear={() => {
          debounced.cancel();
          setText("");
          search("");
        }}
        clearLabel={e.clearSearch}
        maxLength={EXPLORER.searchMaxLength}
        placeholder={e.searchPlaceholder}
        inputClassName="h-12 pr-12"
      />
    </form>
  );
}
