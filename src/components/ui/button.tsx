// Shared button component for all interactive actions across the app.
// Defaults to type="button" so secondary/helper controls inside forms never submit accidentally;
// pass type="submit" explicitly on primary form submission buttons.
import type { ButtonHTMLAttributes, Ref } from "react";
import { BUTTON } from "./surface";

export type ButtonVariant =
  | "primary"
  | "primaryWide"
  | "primarySmall"
  | "secondary"
  | "small"
  | "danger"
  | "dangerFilled"
  | "link"
  | "mutedLink"
  | "icon"
  | "unstyled";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: `${BUTTON.primary} cursor-pointer transition-colors duration-150 hover:bg-blue/90 disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-70`,
  primaryWide: `${BUTTON.primary} w-full cursor-pointer transition-colors duration-150 hover:bg-blue/90 disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-70`,
  primarySmall: `${BUTTON.primarySmall} cursor-pointer transition-colors duration-150 hover:bg-blue/90 disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-70`,
  secondary: `${BUTTON.secondary} cursor-pointer transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-70`,
  small:
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-line bg-card px-4 text-sm font-medium text-navy transition-colors duration-150 hover:border-blue hover:text-blue disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-70",
  danger:
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-line bg-card px-4 text-sm font-medium text-bad transition-colors duration-150 hover:border-bad hover:bg-bad-soft/40 disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-70",
  dangerFilled:
    "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-bad px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-bad/90 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-wait aria-disabled:opacity-70",
  link: "inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-medium text-blue hover:underline disabled:cursor-not-allowed disabled:opacity-60",
  mutedLink:
    "inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm font-medium text-muted underline-offset-4 hover:text-navy hover:underline disabled:cursor-not-allowed disabled:opacity-60",
  icon:
    "inline-flex size-11 cursor-pointer items-center justify-center rounded-xl text-navy transition-colors duration-150 hover:bg-page aria-pressed:bg-info-soft aria-pressed:text-blue aria-disabled:text-muted aria-disabled:hover:bg-transparent disabled:cursor-not-allowed disabled:text-muted",
  unstyled: "",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant = "secondary", type = "button", className = "", ref, ...props }: ButtonProps) {
  const base = VARIANTS[variant];
  const merged = base ? `${base} ${className}`.trim() : className;
  return <button ref={ref} type={type} className={merged || undefined} {...props} />;
}
