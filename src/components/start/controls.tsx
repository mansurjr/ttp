"use client";
// Form pieces for "Build my plan": choice pills (Radix RadioGroup), country chips and a text field.
// Smooth custom controls instead of the browser's radios and checkboxes; errors sit right under the field.
import { RadioGroup } from "radix-ui";
import { useId, type ReactNode } from "react";
import { Icon, icons } from "@/components/ui/icons";

const CHOICE = "inline-flex items-center gap-2 rounded-full border text-sm font-medium outline-none";
const CHOICE_OFF = "border-line bg-card text-ink hover:border-blue/40 hover:text-navy";
const CHOICE_ON = "border-blue bg-info-soft text-blue";

export function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? <p id={id} role="alert" className="text-sm text-bad">{error}</p> : null;
}

export interface Choice {
  value: string;
  label: string;
}

/** One answer out of a few, as pills. */
export function ChoiceGroup({ label, value, options, onChange, error, hideLabel = false }: {
  label: string;
  value: string;
  options: Choice[];
  onChange: (value: string) => void;
  error?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className={hideLabel ? "sr-only" : "text-sm font-medium text-muted"}>{label}</span>
      <RadioGroup.Root
        value={value}
        onValueChange={onChange}
        aria-labelledby={`${id}-label`}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={error ? true : undefined}
        className="flex flex-wrap gap-2"
      >
        {options.map((option) => {
          const on = option.value === value;
          return (
            <RadioGroup.Item
              key={option.value}
              value={option.value}
              className={`${CHOICE} py-2 pr-4 pl-4 ${on ? CHOICE_ON : CHOICE_OFF}`}
            >
              {on ? <Icon icon={icons.done} size={15} /> : null}
              {option.label}
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

/** Any number of countries, each a chip that switches on and off. */
export function CountryChips({ label, values, options, onChange, error }: {
  label: string;
  values: string[];
  options: { code: string; name: string }[];
  onChange: (values: string[]) => void;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-sm font-medium text-muted">{label}</span>
      <div role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
        {options.map((country) => {
          const on = values.includes(country.code);
          return (
            <button
              key={country.code}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? values.filter((c) => c !== country.code) : [...values, country.code])}
              className={`${CHOICE} py-1.5 pr-3.5 pl-3.5 ${on ? CHOICE_ON : CHOICE_OFF}`}
            >
              {on ? <Icon icon={icons.done} size={14} /> : null}
              {country.name}
            </button>
          );
        })}
      </div>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

export function TextField({ label, value, onChange, error, inputMode = "text", placeholder, suffix, className = "" }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: "text" | "numeric" | "decimal";
  placeholder?: string;
  suffix?: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-muted">{label}</label>
      <div className="relative">
        <input
          id={id}
          value={value}
          inputMode={inputMode}
          placeholder={placeholder}
          autoComplete="off"
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 w-full rounded-xl border border-line bg-page pr-3.5 pl-3.5 text-sm text-ink outline-none placeholder:text-muted/70 hover:border-blue/40 hover:bg-card focus:border-blue focus:bg-card aria-invalid:border-bad"
        />
        {suffix ? <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted">{suffix}</span> : null}
      </div>
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}
