// The sign-in look (TopTierPrep design system, auth brand panel): 10px cards, 8px inputs and buttons,
// crisp 1px borders, no pills. The "!" on the radius wins over the pill rule for buttons in globals.css,
// which sits outside Tailwind's layers.

export const AUTH_CARD = "rounded-[10px] border border-line bg-card";

export const AUTH_INPUT =
  "h-11 w-full rounded-lg border border-line bg-page px-3.5 text-sm text-ink outline-none placeholder:text-muted/70 " +
  "hover:border-blue/40 hover:bg-card focus:border-blue focus:bg-card aria-invalid:border-bad";

export const AUTH_BUTTON = {
  primary: "inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg! bg-blue px-5 text-sm font-semibold text-white",
  google:
    "inline-flex h-11 w-full items-center justify-center gap-3 rounded-lg! border border-line bg-card px-5 text-sm font-medium text-ink " +
    "hover:border-navy/30 hover:bg-page",
  secondary:
    "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg! border border-line bg-card px-3.5 text-sm font-medium text-navy " +
    "hover:border-blue hover:text-blue",
} as const;
