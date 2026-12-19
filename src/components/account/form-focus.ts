"use client";
// Keyboard focus for the sign-in, account and plan forms (WCAG 2.4.3, 3.3.1). The send button stays focusable
// while the form sends (aria-disabled, not disabled), because a disabled button drops focus to the top of the page.
import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'input, select, textarea, button, [tabindex]:not([tabindex="-1"])';

/**
 * After a failed send, focus moves to the first field with an error, so the student lands on the problem.
 * A message for the whole form is read out by its role="alert" and focus stays on the button.
 * The first answer (the page load) is skipped.
 */
export function useFocusFirstError(root: RefObject<HTMLElement | null>, answer: unknown, failed: boolean) {
  const first = useRef(answer);
  useEffect(() => {
    if (answer === first.current || !failed || !root.current) return;
    const invalid = root.current.querySelector<HTMLElement>('[aria-invalid="true"]');
    // A radio group is marked as a whole: focus goes to its radio that takes the Tab key.
    const target = invalid && !invalid.matches(FOCUSABLE)
      ? (invalid.querySelector<HTMLElement>('[tabindex="0"]') ?? invalid.querySelector<HTMLElement>(FOCUSABLE))
      : invalid;
    target?.focus();
  }, [answer, failed, root]);
}

/** A ref for a message that replaces the form (with tabIndex={-1}): focus moves to it instead of being lost. */
export function focusOnShow(node: HTMLElement | null) {
  node?.focus();
}
