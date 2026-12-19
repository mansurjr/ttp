"use client";
// Search by university name or major (spec F21). The list follows the typing after a short pause;
// Enter searches at once. Without JavaScript the form still sends ?q= to the same page.
import { useState } from "react";
import { Icon, icons } from "@/components/ui/icons";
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
      <label htmlFor="explorer-q" className="sr-only">{e.searchLabel}</label>
      <div className="relative">
        <Icon icon={icons.search} size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        <input
          id="explorer-q"
          name="q"
          type="search"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            debounced.run(event.target.value);
          }}
          maxLength={EXPLORER.searchMaxLength}
          placeholder={e.searchPlaceholder}
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-full appearance-none rounded-full border border-line bg-card pr-12 pl-11 text-sm text-ink shadow-sm shadow-navy/5 outline-none placeholder:text-muted hover:border-blue/40 focus:border-blue [&::-webkit-search-cancel-button]:appearance-none"
        />
        {text ? (
          <button
            type="button"
            aria-label={e.clearSearch}
            onClick={() => {
              debounced.cancel();
              setText("");
              search("");
            }}
            className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-page hover:text-navy"
          >
            <Icon icon={icons.close} size={16} />
          </button>
        ) : null}
      </div>
    </form>
  );
}
