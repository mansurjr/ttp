"use client";
// "Forgot your password?" form. After sending, it shows the same message for every email (spec 7.5).
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { requestPasswordReset, type ForgotState } from "@/app/(app)/forgot-password/actions";
import { Button } from "@/components/ui/button";
import { accountText as a } from "@/content/account";
import { FormMessage, PendingIcon, TextField } from "./fields";
import { focusOnShow, useFocusFirstError } from "./form-focus";
import { ACCOUNT_BUTTON } from "./styles";

export function ForgotPasswordForm({ signInHref }: { signInHref: string }) {
  const [state, formAction] = useActionState<ForgotState, FormData>(requestPasswordReset, { sent: false, errors: {} });
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  // The field error hides once the student edits the field, until the next try.
  const [editedFor, setEditedFor] = useState<ForgotState | null>(null);
  const [again, setAgain] = useState<ForgotState | null>(null);
  const emailError = editedFor === state ? undefined : state.errors.email;
  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  useFocusFirstError(formRef, state, Object.keys(state.errors).length > 0);
  // "Send another link" brings the form back: focus goes to the email field, not to the top of the page.
  useEffect(() => {
    if (again) emailRef.current?.focus();
  }, [again]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData();
    data.set("email", email);
    startTransition(() => formAction(data));
  };

  if (state.sent && again !== state) {
    return (
      <div ref={focusOnShow} tabIndex={-1} data-no-focus-ring className="flex flex-col gap-4 outline-none">
        <FormMessage tone="ok">{a.forgot.sent}</FormMessage>
        <p className="text-sm text-muted">{a.forgot.sentNote}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <Button variant="unstyled" onClick={() => setAgain(state)} className={ACCOUNT_BUTTON.link}>{a.forgot.again}</Button>
          <Link href={signInHref} className={ACCOUNT_BUTTON.link}>{a.forgot.back}</Link>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-labelledby="forgot-title" className="flex flex-col gap-4">
      <TextField
        inputRef={emailRef}
        name="email"
        type="email"
        label={a.forgot.email}
        placeholder={a.forgot.emailPlaceholder}
        autoComplete="email"
        value={email}
        onChange={(value) => {
          setEmail(value);
          setEditedFor(state);
        }}
        error={emailError}
      />
      {state.errors.form ? <FormMessage tone="bad">{state.errors.form}</FormMessage> : null}
      <Button type="submit" variant="unstyled" aria-disabled={pending} aria-busy={pending} className={`${ACCOUNT_BUTTON.primaryWide} mt-1`}>
        {pending ? <PendingIcon /> : null}
        {pending ? a.forgot.pending : a.forgot.submit}
      </Button>
      <p className="text-sm text-muted">
        <Link href={signInHref} className={ACCOUNT_BUTTON.link}>{a.forgot.back}</Link>
      </p>
    </form>
  );
}
