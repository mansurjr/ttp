"use client";
// "Delete my account" (spec 7.5): a button that opens a confirmation step on the page (no browser pop-up).
// The student types the word, then confirms. Escape or Cancel closes the step and returns focus to the button.
import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { deleteAccount, type DeleteState } from "@/app/(app)/account/actions";
import { Button } from "@/components/ui/button";
import { accountText } from "@/content/account";
import { isDeleteConfirmed } from "@/logic/password-form";
import { FormMessage, PendingIcon, TextField } from "./fields";
import { useFocusFirstError } from "./form-focus";
import { ACCOUNT_BUTTON } from "./styles";

const d = accountText.delete;

export function DeleteAccount() {
  const [state, formAction] = useActionState<DeleteState, FormData>(deleteAccount, { errors: {} });
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [editedFor, setEditedFor] = useState<DeleteState | null>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const wasOpen = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstError(formRef, state, Object.keys(state.errors).length > 0);

  // Focus moves into the step when it opens, and back to the button when it closes.
  useEffect(() => {
    if (open) input.current?.focus();
    else if (wasOpen.current) openButton.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const close = () => {
    if (pending) return;
    setOpen(false);
    setWord("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
  };

  const ready = isDeleteConfirmed(word, d.word);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || !ready) return;
    const data = new FormData();
    data.set("confirm", word);
    startTransition(() => formAction(data));
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-2xl text-sm text-muted">{d.text}</p>
      {!open ? (
        <div>
          <Button ref={openButton} variant="unstyled" onClick={() => setOpen(true)} aria-expanded={false} className={ACCOUNT_BUTTON.danger}>
            {d.open}
          </Button>
        </div>
      ) : (
        <div role="group" aria-labelledby="delete-confirm-title" onKeyDown={onKeyDown} className="flex max-w-md flex-col gap-4 rounded-lg border border-bad/30 bg-bad-soft/40 p-4">
          <h3 id="delete-confirm-title" className="text-sm font-semibold text-bad">{d.confirmTitle}</h3>
          <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
            <TextField
              inputRef={input}
              name="confirm"
              label={d.confirmLabel(d.word)}
              autoComplete="off"
              value={word}
              onChange={(value) => {
                setWord(value);
                setEditedFor(state);
              }}
              error={editedFor === state ? undefined : state.errors.confirm}
            />
            {state.errors.form ? <FormMessage tone="bad">{state.errors.form}</FormMessage> : null}
            <div className="flex flex-wrap items-center gap-3">
              {/* Off until the word is typed. While it sends it is only aria-disabled, so focus stays on it. */}
              <Button type="submit" variant="unstyled" disabled={!ready} aria-disabled={pending} aria-busy={pending} className={ACCOUNT_BUTTON.dangerFilled}>
                {pending ? <PendingIcon /> : null}
                {pending ? d.pending : d.submit}
              </Button>
              <Button variant="unstyled" onClick={close} aria-disabled={pending} className={ACCOUNT_BUTTON.secondary}>
                {d.cancel}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
