// Account and password pages: the same look as the sign-in pages (TopTierPrep design system): 10px cards,
// 8px inputs, crisp 1px borders. The "!" on the radius wins over the pill rule for buttons in globals.css,
// which sits outside Tailwind's layers.

export const ACCOUNT_CARD = "rounded-[10px] border border-line bg-card";

export const ACCOUNT_INPUT =
  "h-11 w-full rounded-lg border border-line bg-page px-3.5 text-sm text-ink outline-none placeholder:text-muted/70 " +
  "hover:border-blue/40 hover:bg-card focus:border-blue focus:bg-card aria-invalid:border-bad";

// While a form sends, its button is aria-disabled (so it keeps keyboard focus) and looks like a disabled one.
const BUSY = "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

export const ACCOUNT_BUTTON = {
  /** Full width, for the small sign-in style cards. */
  primaryWide: `inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg! bg-blue px-5 text-sm font-semibold text-white ${BUSY}`,
  primary: `inline-flex h-11 items-center justify-center gap-2 rounded-lg! bg-blue px-4 text-sm font-semibold text-white ${BUSY}`,
  secondary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-lg! border border-line bg-card px-4 text-sm font-medium text-navy " +
    `hover:border-blue hover:text-blue ${BUSY}`,
  danger:
    "inline-flex h-11 items-center justify-center gap-2 rounded-lg! border border-bad/40 bg-card px-4 text-sm font-semibold text-bad " +
    "hover:border-bad hover:bg-bad-soft",
  dangerFilled: `inline-flex h-11 items-center justify-center gap-2 rounded-lg! bg-bad px-4 text-sm font-semibold text-white hover:bg-bad/90 ${BUSY}`,
  /** A link on its own line or next to a button: 44 px tall to tap. */
  link: "inline-flex min-h-11 items-center font-medium text-blue underline-offset-4 hover:underline",
} as const;
