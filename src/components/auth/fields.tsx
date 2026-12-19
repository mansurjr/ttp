"use client";
// Email, name and password fields for sign-in and sign-up. Same feel as the plan form controls
// (src/components/start/controls.tsx), with 8px corners. The error sits right under its field.
import type { ReactNode } from "react";
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { useId, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { authText } from "@/content/auth";
import { AUTH_INPUT, AUTH_LABEL } from "./styles";

function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? <p id={id} role="alert" className="text-sm font-medium text-bad">{error}</p> : null;
}

interface FieldProps {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  autoComplete: string;
}

export function AuthTextField({ name, label, value, onChange, error, hint, autoComplete, type = "text", placeholder }: FieldProps & {
  type?: "text" | "email";
  placeholder?: string;
}) {
  const id = useId();
  const described = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={AUTH_LABEL}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoCapitalize={type === "email" ? "none" : undefined}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
        className={AUTH_INPUT}
      />
      {hint && !error ? <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p> : null}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

/** A password field with a show/hide switch inside it and an optional right-aligned label action. */
export function PasswordField({ name, label, labelAction, value, onChange, error, hint, autoComplete }: FieldProps & { labelAction?: ReactNode }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const described = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className={AUTH_LABEL}>{label}</label>
        {labelAction}
      </div>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          className={`${AUTH_INPUT} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? authText.fields.hidePassword : authText.fields.showPassword}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-page hover:text-navy"
        >
          <Icon icon={visible ? ViewOffSlashIcon : ViewIcon} size={18} />
        </button>
      </div>
      {hint && !error ? <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p> : null}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}
