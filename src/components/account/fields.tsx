"use client";
// Email and password fields for the account and password pages, built on the shared TextField / PasswordField.
import type { ReactNode, Ref } from "react";
import { PasswordField as BasePasswordField, TextField as BaseTextField } from "@/components/ui/field";
import { Icon, icons } from "@/components/ui/icons";
import { accountText } from "@/content/account";
import { ACCOUNT_INPUT } from "./styles";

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

export function TextField({ name, label, value, onChange, error, hint, autoComplete, inputRef, type = "text", placeholder }: FieldProps & {
  type?: "text" | "email";
  placeholder?: string;
}) {
  return (
    <BaseTextField
      inputRef={inputRef}
      name={name}
      type={type}
      label={label}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      hint={hint}
      error={error}
      autoComplete={autoComplete}
      autoCapitalize="none"
      spellCheck={false}
      inputClassName={ACCOUNT_INPUT}
      replaceInputClass
    />
  );
}

/** A password field with a show/hide switch inside it. */
export function PasswordField({ name, label, value, onChange, error, hint, autoComplete, inputRef }: FieldProps) {
  return (
    <BasePasswordField
      inputRef={inputRef}
      name={name}
      label={label}
      value={value}
      onChange={onChange}
      error={error}
      hint={hint}
      autoComplete={autoComplete}
      showLabel={accountText.password.show}
      hideLabelText={accountText.password.hide}
      inputClassName={`${ACCOUNT_INPUT} pr-12`}
    />
  );
}

/** A message for the whole form: green when something worked, red when it did not. Read out when it appears. */
export function FormMessage({ tone, children }: { tone: "ok" | "bad" | "info"; children: ReactNode }) {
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
