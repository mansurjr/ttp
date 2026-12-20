// Sign-in look adapted from dsat_front: bold pill tabs, 14px inputs, pill buttons,
// full-viewport rounded split brand panel, and full Light + Night theme support via globals.css tokens.

export const AUTH_INPUT =
  "h-11 w-full rounded-[14px] border-[1.5px] border-line bg-card px-3.5 text-sm text-ink outline-none placeholder:text-muted/70 " +
  "hover:border-blue/40 focus:border-blue focus:ring-3 focus:ring-info-soft aria-invalid:border-bad";

export const AUTH_LABEL = "text-sm font-semibold text-navy";

export const AUTH_BUTTON = {
  primary:
    "inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue/90 aria-disabled:cursor-not-allowed aria-disabled:opacity-55",
  google:
    "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-line bg-card px-5 text-sm font-medium text-ink " +
    "hover:border-blue/40 hover:bg-page aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
  secondary:
    "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg! border border-line bg-card px-3.5 text-sm font-medium text-navy lg:h-9 " +
    "hover:border-blue hover:text-blue",
} as const;
