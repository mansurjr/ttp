"use client";
// Custom switch instead of a browser checkbox. The track color fades; the knob jumps (user rule: no moving animations).
// State is always shown with text next to it (spec 3.2: never color alone).

export function Toggle({ on, disabled, label, text, onChange }: {
  on: boolean;
  disabled?: boolean;
  /** Accessible name of the switch. */
  label: string;
  /** Visible text next to the switch. */
  text?: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      // 44 px tall to tap; the negative margin keeps the switch's own height in the layout.
      className="group -my-3 inline-flex min-h-11 items-center gap-2 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${on ? "bg-blue" : "bg-field-line"}`}
      >
        <span
          className={`absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm ${on ? "translate-x-4" : "translate-x-0"}`}
        />
      </span>
      {text ? <span className={on ? "text-ink" : "text-muted"}>{text}</span> : null}
    </button>
  );
}
