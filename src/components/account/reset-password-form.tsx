"use client";
// New password after a reset link: typed twice. The server checks it again (parseNewPassword) and then opens Home.
import Link from "next/link";
import { useActionState, useRef, useState, useTransition, type FormEvent } from "react";
import { setNewPassword, type ResetState } from "@/app/(app)/reset-password/actions";
import { Button } from "@/components/ui/button";
import { PASSWORD_LENGTH } from "@/config/auth";
import { accountText as a } from "@/content/account";
import { FormMessage, PasswordField, PendingIcon } from "./fields";
import { focusOnShow, useFocusFirstError } from "./form-focus";
import { ACCOUNT_BUTTON } from "./styles";

type Field = "password" | "confirm";

export function ResetPasswordForm() {
  const [state, formAction] = useActionState<ResetState, FormData>(setNewPassword, { errors: {} });
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState<Record<Field, string>>({ password: "", confirm: "" });
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstError(formRef, state, Object.keys(state.errors).length > 0);
  const [edited, setEdited] = useState<{ for: ResetState; fields: Field[] }>({ for: state, fields: [] });
  const errorFor = (field: Field) => (edited.for === state && edited.fields.includes(field) ? undefined : state.errors[field]);

  const set = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setEdited((prev) => ({ for: state, fields: [...(prev.for === state ? prev.fields : []), field] }));
  };

  // Submitted by hand, so React does not empty the fields when the server sends errors back.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData();
    data.set("password", values.password);
    data.set("confirm", values.confirm);
    startTransition(() => formAction(data));
  };

  if (state.expired) {
    return (
      <div ref={focusOnShow} tabIndex={-1} data-no-focus-ring className="flex flex-col gap-4 outline-none">
        <FormMessage tone="bad">{a.reset.expired}</FormMessage>
        <Link href="/forgot-password" className={ACCOUNT_BUTTON.primaryWide}>{a.reset.newLink}</Link>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-labelledby="reset-title" className="flex flex-col gap-4">
      <PasswordField
        name="password"
        label={a.password.new}
        autoComplete="new-password"
        hint={a.password.hint(PASSWORD_LENGTH.min)}
        value={values.password}
        onChange={set("password")}
        error={errorFor("password")}
      />
      <PasswordField name="confirm" label={a.password.confirm} autoComplete="new-password" value={values.confirm} onChange={set("confirm")} error={errorFor("confirm")} />
      {state.errors.form ? <FormMessage tone="bad">{state.errors.form}</FormMessage> : null}
      <Button type="submit" variant="unstyled" aria-disabled={pending} aria-busy={pending} className={`${ACCOUNT_BUTTON.primaryWide} mt-1`}>
        {pending ? <PendingIcon /> : null}
        {pending ? a.reset.pending : a.reset.submit}
      </Button>
    </form>
  );
}
