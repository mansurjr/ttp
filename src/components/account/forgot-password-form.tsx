"use client";
// "Forgot your password?" form. After sending, it shows the same message for every email (spec 7.5).
import Link from "next/link";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { requestPasswordReset, type ForgotState } from "@/app/(app)/forgot-password/actions";
import { accountText as a } from "@/content/account";
import { FormMessage, PendingIcon, TextField } from "./fields";
import { ACCOUNT_BUTTON } from "./styles";

export function ForgotPasswordForm({ signInHref }: { signInHref: string }) {
  const [state, formAction] = useActionState<ForgotState, FormData>(requestPasswordReset, { sent: false, errors: {} });
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  // The field error hides once the student edits the field, until the next try.
  const [editedFor, setEditedFor] = useState<ForgotState | null>(null);
  const [again, setAgain] = useState<ForgotState | null>(null);
  const emailError = editedFor === state ? undefined : state.errors.email;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData();
    data.set("email", email);
    startTransition(() => formAction(data));
  };

  if (state.sent && again !== state) {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage tone="ok">{a.forgot.sent}</FormMessage>
        <p className="text-sm text-muted">{a.forgot.sentNote}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <button type="button" onClick={() => setAgain(state)} className={ACCOUNT_BUTTON.link}>{a.forgot.again}</button>
          <Link href={signInHref} className={ACCOUNT_BUTTON.link}>{a.forgot.back}</Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="forgot-title" className="flex flex-col gap-4">
      <TextField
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
      <button type="submit" disabled={pending} aria-busy={pending} className={`${ACCOUNT_BUTTON.primaryWide} mt-1`}>
        {pending ? <PendingIcon /> : null}
        {pending ? a.forgot.pending : a.forgot.submit}
      </button>
      <p className="text-sm text-muted">
        <Link href={signInHref} className={ACCOUNT_BUTTON.link}>{a.forgot.back}</Link>
      </p>
    </form>
  );
}
