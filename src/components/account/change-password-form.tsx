"use client";
// "Change password" on the Account page: current password, then the new one typed twice.
// The server checks all of it again (parseChangePassword) and checks the current password with the sign-in server.
import Link from "next/link";
import { useActionState, useRef, useState, useTransition, type FormEvent } from "react";
import { changePassword, type PasswordState } from "@/app/(app)/account/actions";
import { Button } from "@/components/ui/button";
import { PASSWORD_LENGTH } from "@/config/auth";
import { accountText as a } from "@/content/account";
import { FormMessage, PasswordField, PendingIcon } from "./fields";
import { useFocusFirstError } from "./form-focus";
import { ACCOUNT_BUTTON } from "./styles";

type Field = "current" | "password" | "confirm";
const EMPTY: Record<Field, string> = { current: "", password: "", confirm: "" };

export function ChangePasswordForm() {
  const [state, formAction] = useActionState<PasswordState, FormData>(changePassword, { errors: {} });
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState(EMPTY);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstError(formRef, state, Object.keys(state.errors).length > 0);
  const [edited, setEdited] = useState<{ for: PasswordState; fields: Field[] }>({ for: state, fields: [] });
  // After a change the fields empty themselves once, for the answer that said "done".
  const [clearedFor, setClearedFor] = useState<PasswordState>(state);
  if (state.done && clearedFor !== state) {
    setClearedFor(state);
    setValues(EMPTY);
  }
  const editedNow = edited.for === state ? edited.fields : [];
  const errorFor = (field: Field) => (editedNow.includes(field) ? undefined : state.errors[field]);
  const showDone = state.done && editedNow.length === 0;

  const set = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setEdited((prev) => ({ for: state, fields: [...(prev.for === state ? prev.fields : []), field] }));
  };

  // Submitted by hand, so React does not empty the fields when the server sends errors back.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData();
    data.set("current", values.current);
    data.set("password", values.password);
    data.set("confirm", values.confirm);
    startTransition(() => formAction(data));
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-labelledby="account-password" className="flex max-w-md flex-col gap-4">
      <PasswordField name="current" label={a.password.current} autoComplete="current-password" value={values.current} onChange={set("current")} error={errorFor("current")} />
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
      {showDone ? <FormMessage tone="ok">{a.password.done}</FormMessage> : null}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button type="submit" variant="unstyled" aria-disabled={pending} aria-busy={pending} className={ACCOUNT_BUTTON.primary}>
          {pending ? <PendingIcon /> : null}
          {pending ? a.password.pending : a.password.submit}
        </Button>
        <Link href="/forgot-password" className={`text-sm ${ACCOUNT_BUTTON.link}`}>{a.password.forgot}</Link>
      </div>
    </form>
  );
}
