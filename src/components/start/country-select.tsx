"use client";
// A searchable country list (combobox) for the plan form: type a few letters, then pick with the mouse, a finger
// or the arrow keys and Enter. Every country is offered (user decision, 19 Dec 2026).
// 16px text, so phones do not zoom in when the field gets focus. Nothing moves: the list just appears.
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { startText as s } from "@/content/start";
import { countryName, searchCountries, type CountryOption } from "@/logic/countries";
import { FieldError } from "./controls";

export function CountrySelect({ label, value, onChange, error }: {
  label: string;
  value: string;
  onChange: (code: string) => void;
  error?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (code: string) => `${id}-option-${code}`;
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  // null while the student is not typing: the field then shows the chosen country.
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchCountries(query ?? ""), [query]);
  const current = results[active];

  const show = (list: CountryOption[]) => {
    const chosen = list.findIndex((c) => c.code === value);
    setActive(chosen >= 0 ? chosen : 0);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setQuery(null);
  };
  const choose = (country: CountryOption) => {
    onChange(country.code);
    close();
  };
  const move = (index: number) => {
    const next = Math.max(0, Math.min(results.length - 1, index));
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) show(results);
      else move(active + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter") {
      // Enter picks a country; it never sends the whole form from this field.
      event.preventDefault();
      if (open && current) choose(current);
      else show(results);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      close();
    }
  };

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted">{label}</label>
      <div className="relative">
        <Icon icon={icons.search} size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && current ? optionId(current.code) : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={s.fields.countryPlaceholder}
          value={query ?? (value ? countryName(value) : "")}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onClick={() => (open ? close() : show(results))}
          onFocus={(event) => event.target.select()}
          onBlur={close}
          onKeyDown={onKeyDown}
          className="h-12 w-full rounded-xl border border-line bg-page pr-10 pl-11 text-base text-ink outline-none placeholder:text-muted/70 hover:border-blue/40 hover:bg-card focus:border-blue focus:bg-card aria-invalid:border-bad"
        />
        <Icon icon={icons.expand} size={18} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-muted" />
      </div>
      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-full right-0 left-0 z-30 mt-1 max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-line bg-card p-1 shadow-lg shadow-navy/10"
        >
          {results.length ? (
            results.map((country, index) => {
              const chosen = country.code === value;
              return (
                <li
                  key={country.code}
                  id={optionId(country.code)}
                  role="option"
                  aria-selected={chosen}
                  // mousedown would blur the field and close the list before the click lands.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(country)}
                  onMouseMove={() => index !== active && setActive(index)}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-base ${
                    index === active ? "bg-info-soft text-navy" : "text-ink"
                  } ${chosen ? "font-semibold" : ""}`}
                >
                  {country.name}
                  {chosen ? <Icon icon={icons.done} size={16} className="shrink-0 text-blue" /> : null}
                </li>
              );
            })
          ) : (
            <li role="presentation" className="px-3 py-2 text-base text-muted">{s.fields.noCountry}</li>
          )}
        </ul>
      ) : null}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}
