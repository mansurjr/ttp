"use client";
// Email and password fields for the account and password pages. The error sits right under its field,
// and the field points to it with aria-describedby.
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { useId, useState, type Ref } from "react";
import { Icon, icons } from "@/components/ui/icons";
import { accountText } from "@/content/account";
import { ACCOUNT_INPUT } from "./styles";

// role="alert": the error is read out when it appears, as on the sign-in pages.
function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? <p id={id} role="alert" className="text-xs font-medium text-bad">{error}</p> : null;
}

interface FieldProps {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  autoComplete: string;
  inputRef?: Ref<HTMLInputElement>;
}

function describedBy(id: string, error?: string, hint?: string) {
  return [error ? `${id}-error` : "", hint && !error ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
}

export function TextField({ name, label, value, onChange, error, hint, autoComplete, inputRef, type = "text", placeholder }: FieldProps & {
  type?: "text" | "email";
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted">{label}</label>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        autoCapitalize="none"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={ACCOUNT_INPUT}
      />
      {hint && !error ? <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p> : null}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

/** A password field with a show/hide switch inside it. */
export function PasswordField({ name, label, value, onChange, error, hint, autoComplete, inputRef }: FieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted">{label}</label>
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
          className={`${ACCOUNT_INPUT} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? accountText.password.hide : accountText.password.show}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-page hover:text-navy"
        >
          <Icon icon={visible ? ViewOffSlashIcon : ViewIcon} size={18} />
        </button>
      </div>
      {hint && !error ? <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p> : null}
      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

/** A message for the whole form: green when something worked, red when it did not. Read out when it appears. */
export function FormMessage({ tone, children }: { tone: "ok" | "bad" | "info"; children: React.ReactNode }) {
  const look = {
    ok: "border-ok/25 bg-ok-soft text-ok",
    bad: "border-bad/25 bg-bad-soft text-bad",
    info: "border-info/20 bg-info-soft text-info",
  }[tone];
  const icon = tone === "ok" ? icons.verified : tone === "bad" ? icons.warning : icons.info;
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium ${look}`}>
      <Icon icon={icon} size={16} className="mt-0.5" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export function PendingIcon() {
  return <Icon icon={icons.working} size={16} />;
}
