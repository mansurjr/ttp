"use client";
// Email, name and password fields for sign-in and sign-up, built on the shared TextField / PasswordField.
import type { ReactNode } from "react";
import { PasswordField as BasePasswordField, TextField as BaseTextField } from "@/components/ui/field";
import { authText } from "@/content/auth";
import { AUTH_INPUT, AUTH_LABEL } from "./styles";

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
  return (
    <BaseTextField
      name={name}
      type={type}
      label={label}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      hint={hint}
      error={error}
      autoComplete={autoComplete}
      autoCapitalize={type === "email" ? "none" : undefined}
      spellCheck={false}
      labelClassName={AUTH_LABEL}
      inputClassName={AUTH_INPUT}
      replaceInputClass
    />
  );
}

/** A password field with a show/hide switch inside it and an optional right-aligned label action. */
export function PasswordField({ name, label, labelAction, value, onChange, error, hint, autoComplete }: FieldProps & { labelAction?: ReactNode }) {
  return (
    <BasePasswordField
      name={name}
      label={label}
      labelAction={labelAction}
      value={value}
      onChange={onChange}
      error={error}
      hint={hint}
      autoComplete={autoComplete}
      showLabel={authText.fields.showPassword}
      hideLabelText={authText.fields.hidePassword}
      labelClassName={AUTH_LABEL}
      inputClassName={`${AUTH_INPUT} pr-12`}
      toggleClassName="group absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-[14px] text-muted [--focus-offset:-2px] hover:text-navy"
    />
  );
}
