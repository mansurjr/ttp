"use client";
// Shared labelled text, password, date, search, hidden and multiline fields matching Select (src/components/ui/select.tsx).
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { useId, useState, type FocusEventHandler, type KeyboardEventHandler, type MouseEventHandler, type ReactNode, type Ref } from "react";
import { Button } from "./button";
import { Icon, icons } from "./icons";

const BASE =
  "w-full rounded-xl border border-field-line bg-page px-3.5 text-sm text-ink outline-none placeholder:text-muted/80 hover:border-blue hover:bg-card focus:border-blue focus:bg-card aria-invalid:border-bad";

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  return [error ? `${id}-error` : "", hint && !error ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
}

export interface TextFieldProps {
  id?: string;
  name?: string;
  type?: "text" | "email" | "password" | "date" | "search";
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  maxLength?: number;
  inputMode?: "text" | "numeric" | "decimal" | "email" | "search";
  autoComplete?: string;
  autoCapitalize?: string;
  spellCheck?: boolean;
  enterKeyHint?: "enter" | "done" | "go" | "next" | "previous" | "search" | "send";
  hideLabel?: boolean;
  className?: string;
  labelClassName?: string;
  inputClassName?: string;
  replaceInputClass?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
  role?: string;
  ariaExpanded?: boolean;
  ariaControls?: string;
  ariaAutocomplete?: "none" | "inline" | "list" | "both";
  ariaActivedescendant?: string;
  onClick?: MouseEventHandler<HTMLInputElement>;
  onFocus?: FocusEventHandler<HTMLInputElement>;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
}

export function TextField({
  id: explicitId,
  name,
  type = "text",
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  required,
  maxLength,
  inputMode,
  autoComplete = "off",
  autoCapitalize,
  spellCheck,
  enterKeyHint,
  hideLabel = false,
  className = "",
  labelClassName = "",
  inputClassName = "",
  replaceInputClass = false,
  leading,
  trailing,
  inputRef,
  role,
  ariaExpanded,
  ariaControls,
  ariaAutocomplete,
  ariaActivedescendant,
  onClick,
  onFocus,
  onBlur,
  onKeyDown,
}: TextFieldProps) {
  const generatedId = useId();
  const id = explicitId ?? generatedId;
  const inputEl = (
    <input
      ref={inputRef}
      id={id}
      name={name}
      type={type}
      value={value}
      required={required}
      inputMode={inputMode}
      maxLength={maxLength}
      placeholder={placeholder}
      autoComplete={autoComplete}
      autoCapitalize={autoCapitalize}
      spellCheck={spellCheck}
      enterKeyHint={enterKeyHint}
      role={role}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
      aria-autocomplete={ariaAutocomplete}
      aria-activedescendant={ariaActivedescendant}
      onChange={(event) => onChange(event.target.value)}
      onClick={onClick}
      onFocus={onFocus}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(id, error, hint)}
      className={replaceInputClass ? inputClassName : inputClassName ? `${BASE} h-11 ${inputClassName}` : `${BASE} h-11`}
    />
  );

  return (
    <div className={`flex flex-col gap-1.5 ${className}`.trim()}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : `text-sm font-medium text-muted ${labelClassName}`.trim()}>
        {label}
      </label>
      {leading || trailing ? (
        <div className="relative">
          {leading}
          {inputEl}
          {trailing}
        </div>
      ) : (
        inputEl
      )}
      {hint && !error ? <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="text-sm font-medium text-bad">{error}</p> : null}
    </div>
  );
}

export interface TextareaFieldProps {
  id?: string;
  name?: string;
  label?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  rows?: number;
  maxLength?: number;
  disabled?: boolean;
  hideLabel?: boolean;
  className?: string;
  textareaClassName?: string;
  textareaRef?: Ref<HTMLTextAreaElement>;
  onKeyDown?: KeyboardEventHandler<HTMLTextAreaElement>;
}

export function TextareaField({
  id: explicitId,
  name,
  label,
  ariaLabel,
  value,
  onChange,
  placeholder,
  hint,
  error,
  rows = 3,
  maxLength,
  disabled,
  hideLabel = false,
  className = "",
  textareaClassName = "",
  textareaRef,
  onKeyDown,
}: TextareaFieldProps) {
  const generatedId = useId();
  const id = explicitId ?? generatedId;
  return (
    <div className={`flex flex-col gap-1.5 ${className}`.trim()}>
      {label ? (
        <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium text-muted"}>
          {label}
        </label>
      ) : null}
      <textarea
        ref={textareaRef}
        id={id}
        name={name}
        rows={rows}
        maxLength={maxLength}
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        aria-label={!label ? ariaLabel : undefined}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={textareaClassName || `${BASE} resize-y py-3 text-base leading-6`}
      />
      {hint && !error ? <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="text-sm font-medium text-bad">{error}</p> : null}
    </div>
  );
}

export interface SearchFieldProps {
  id?: string;
  name?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  clearLabel?: string;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  inputClassName?: string;
}

export function SearchField({
  id: explicitId,
  name,
  label,
  value,
  onChange,
  onClear,
  clearLabel = "Clear search",
  placeholder,
  maxLength,
  className = "",
  inputClassName = "",
}: SearchFieldProps) {
  const generatedId = useId();
  const id = explicitId ?? generatedId;
  return (
    <div className={`relative ${className}`.trim()}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <Icon icon={icons.search} size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
      <input
        id={id}
        name={name}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        className={`h-11 w-full appearance-none rounded-full border border-line bg-card pr-11 pl-11 text-sm text-ink shadow-sm shadow-navy/5 outline-none placeholder:text-muted hover:border-blue/40 focus:border-blue [&::-webkit-search-cancel-button]:appearance-none ${inputClassName}`.trim()}
      />
      {value && onClear ? (
        <Button
          variant="icon"
          aria-label={clearLabel}
          onClick={onClear}
          className="absolute top-1/2 right-0.5 -translate-y-1/2 rounded-full text-muted hover:text-navy"
        >
          <Icon icon={icons.close} size={16} />
        </Button>
      ) : null}
    </div>
  );
}

export function HiddenField({ name, value }: { name: string; value: string }) {
  return <input type="hidden" name={name} value={value} />;
}

export interface PasswordFieldProps {
  id?: string;
  name: string;
  label: string;
  labelAction?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  autoComplete: string;
  inputRef?: Ref<HTMLInputElement>;
  showLabel: string;
  hideLabelText: string;
  labelClassName?: string;
  inputClassName?: string;
  toggleClassName?: string;
}

export function PasswordField({
  id: explicitId,
  name,
  label,
  labelAction,
  value,
  onChange,
  error,
  hint,
  autoComplete,
  inputRef,
  showLabel,
  hideLabelText,
  labelClassName = "text-sm font-medium text-muted",
  inputClassName = `${BASE} h-11 pr-12`,
  toggleClassName = "group absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-lg text-muted [--focus-offset:-2px] hover:text-navy",
}: PasswordFieldProps) {
  const generatedId = useId();
  const id = explicitId ?? generatedId;
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      {labelAction ? (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className={labelClassName}>{label}</label>
          {labelAction}
        </div>
      ) : (
        <label htmlFor={id} className={labelClassName}>{label}</label>
      )}
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={inputClassName}
        />
        <Button
          variant="unstyled"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? hideLabelText : showLabel}
          aria-pressed={visible}
          aria-controls={id}
          className={toggleClassName}
        >
          <span className="flex size-8 items-center justify-center rounded-md group-hover:bg-page">
            <Icon icon={visible ? ViewOffSlashIcon : ViewIcon} size={18} />
          </span>
        </Button>
      </div>
      {hint && !error ? <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="text-sm font-medium text-bad">{error}</p> : null}
    </div>
  );
}
