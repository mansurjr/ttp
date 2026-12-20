"use client";
// A labelled dropdown built on Radix Select, instead of the browser's <select>: a soft rounded field and a
// floating list. Keyboard, screen reader and type-ahead support come from Radix.
import { Select as RadixSelect } from "radix-ui";
import { useId } from "react";
import { Icon, icons } from "./icons";

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({ label, value, options, onChange, className = "", placeholder, error, id: explicitId, hideLabel = false }: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  className?: string;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  /** A message under the field; the field is marked invalid. */
  error?: string;
  /** Optional explicit trigger id. */
  id?: string;
  /** Keep the label for screen readers while hiding it visually. */
  hideLabel?: boolean;
}) {
  const generatedId = useId();
  const id = explicitId ?? generatedId;
  const selected = options.find((option) => option.value === value);
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium text-muted"}>{label}</label>
      <RadixSelect.Root value={value} onValueChange={onChange}>
        <RadixSelect.Trigger
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          // pl/pr instead of px: the global pill rule for outlined buttons must not apply to a field.
          className="group flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-field-line bg-page pr-3 pl-3.5 text-left text-sm text-ink hover:border-blue hover:bg-card data-[state=open]:border-blue data-[state=open]:bg-card aria-invalid:border-bad data-placeholder:text-muted"
        >
          {/* The chosen label is passed in, so it shows in the server HTML before the list mounts. */}
          <span className="truncate"><RadixSelect.Value placeholder={placeholder}>{selected?.label}</RadixSelect.Value></span>
          <RadixSelect.Icon asChild>
            <span className="inline-flex text-muted group-data-[state=open]:rotate-180">
              <Icon icon={icons.expand} size={16} />
            </span>
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal>
          <RadixSelect.Content
            position="popper"
            sideOffset={6}
            className="z-50 max-h-[min(22rem,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] min-w-44 overflow-hidden rounded-xl border border-line bg-card shadow-lg shadow-navy/10 data-[state=open]:animate-pop-in"
          >
            <RadixSelect.ScrollUpButton className="flex h-6 items-center justify-center text-muted">
              <Icon icon={icons.expand} size={14} className="rotate-180" />
            </RadixSelect.ScrollUpButton>
            <RadixSelect.Viewport className="p-1">
              {options.map((option) => (
                <RadixSelect.Item
                  key={option.value}
                  value={option.value}
                  className="relative flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg py-2 pr-3 pl-3 lg:min-h-0 text-sm text-ink outline-none select-none transition-colors duration-150 data-highlighted:bg-page data-highlighted:text-navy data-[state=checked]:font-medium data-[state=checked]:text-blue"
                >
                  <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                  <RadixSelect.ItemIndicator>
                    <Icon icon={icons.done} size={15} />
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
            <RadixSelect.ScrollDownButton className="flex h-6 items-center justify-center text-muted">
              <Icon icon={icons.expand} size={14} />
            </RadixSelect.ScrollDownButton>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
      {error ? <p id={`${id}-error`} role="alert" className="text-sm text-bad">{error}</p> : null}
    </div>
  );
}
