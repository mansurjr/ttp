"use client";
// Sign-in and sign-up form (spec F2). The server checks every value again (parseSignIn, parseSignUp);
// this form keeps what was typed and shows the errors under each field.
import Link from "next/link";
import { useActionState, useRef, useState, useTransition, type FormEvent } from "react";
import { signIn, signUp, type AuthFormState } from "@/app/(auth)/actions";
import { useFocusFirstError } from "@/components/account/form-focus";
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";
import { AFTER_SIGN_IN, PASSWORD_LENGTH } from "@/config/auth";
import { authText as a } from "@/content/auth";
import { AuthTextField, PasswordField } from "./fields";
import { GoogleButton } from "./google-button";
import { AUTH_BUTTON } from "./styles";

type Mode = "signin" | "signup";
type Field = "email" | "password" | "firstName";

export function AuthForm({ mode, next, initialError, keepPlan = false }: {
  mode: Mode;
  next: string;
  /** A message from the address, like a Google sign-in that did not finish. */
  initialError?: string;
  /** The visitor already has an anonymous plan that sign-up keeps. */
  keepPlan?: boolean;
}) {
  const signingUp = mode === "signup";
  const text = signingUp ? a.signUp : a.signIn;
  const [state, formAction] = useActionState<AuthFormState, FormData>(signingUp ? signUp : signIn, {
    errors: initialError ? { form: initialError } : {},
  });
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstError(formRef, state, Object.keys(state.errors).length > 0);
  const [values, setValues] = useState<Record<Field, string>>({ email: "", password: "", firstName: "" });
  // A field's error hides once the student changes that field, until the next try.
  const [edited, setEdited] = useState<{ for: AuthFormState; fields: Field[] }>({ for: state, fields: [] });
  const editedNow = edited.for === state ? edited.fields : [];
  const errorFor = (field: Field) => (editedNow.includes(field) ? undefined : state.errors[field]);

  const set = (field: Field) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setEdited((prev) => ({ for: state, fields: [...(prev.for === state ? prev.fields : []), field] }));
  };

  // Submitted by hand, so React does not reset the fields when the server sends errors back.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData();
    data.set("email", values.email);
    data.set("password", values.password);
    if (signingUp) data.set("firstName", values.firstName);
    data.set("next", next);
    startTransition(() => formAction(data));
  };

  const query = next === AFTER_SIGN_IN ? "" : `?next=${encodeURIComponent(next)}`;
  const switchHref = `${signingUp ? "/signin" : "/signup"}${query}`;

  return (
    <div key={mode} className={`flex flex-col gap-4 ${signingUp ? "auth-enter-right" : "auth-enter-left"}`}>
      <header className="flex flex-col gap-1">
        <h1 id="auth-title" className="font-display text-[26px] leading-tight font-semibold tracking-[-0.02em] text-navy">{text.title}</h1>
        <p className="text-sm text-muted">{text.subtitle}</p>
        {signingUp && keepPlan ? (
          <p role="note" className="mt-2 flex items-start gap-2 rounded-[14px] border border-ok/25 bg-ok-soft px-3.5 py-2.5 text-sm text-ok">
            <Icon icon={icons.verified} size={16} className="mt-0.5" />
            {a.signUp.keepPlan}
          </p>
        ) : null}
      </header>

      {/* Always shown (user decision, 19 Dec 2026). Without Google set up, a click shows a plain error here. */}
      <div className="flex flex-col gap-4">
        <GoogleButton next={next} from={mode} note={keepPlan ? a.google.newAccountNote : undefined} />
        <div className="flex items-center gap-2.5 text-sm text-muted" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          {a.google.or}
          <span className="h-px flex-1 bg-line" />
        </div>
      </div>

      <form ref={formRef} onSubmit={submit} noValidate aria-labelledby="auth-title" className="flex flex-col gap-3.5">
        {signingUp ? (
          <AuthTextField name="firstName" label={a.fields.firstName} autoComplete="given-name" value={values.firstName} onChange={set("firstName")} error={errorFor("firstName")} />
        ) : null}
        <AuthTextField
          name="email"
          type="email"
          label={a.fields.email}
          placeholder={a.fields.emailPlaceholder}
          autoComplete="email"
          value={values.email}
          onChange={set("email")}
          error={errorFor("email")}
        />
        <PasswordField
          name="password"
          label={a.fields.password}
          labelAction={
            signingUp ? undefined : (
              <Link href="/forgot-password" className="-my-3 inline-flex items-center py-3 text-sm font-semibold text-blue hover:underline">
                {a.signIn.forgotPassword}
              </Link>
            )
          }
          autoComplete={signingUp ? "new-password" : "current-password"}
          hint={signingUp ? a.fields.passwordHint(PASSWORD_LENGTH.min) : undefined}
          value={values.password}
          onChange={set("password")}
          error={errorFor("password")}
        />

        {state.errors.form ? (
          <p role="alert" className="flex items-start gap-2 rounded-[14px] border border-bad/25 bg-bad-soft px-3.5 py-2.5 text-sm font-semibold text-bad">
            <Icon icon={icons.warning} size={16} className="mt-0.5" />
            {state.errors.form}
          </p>
        ) : null}

        {/* aria-disabled, not disabled: a disabled button would drop keyboard focus to the top of the page. */}
        <Button type="submit" variant="unstyled" aria-disabled={pending} aria-busy={pending} className={`${AUTH_BUTTON.primary} mt-1`}>
          {pending ? <Icon icon={icons.working} size={16} /> : null}
          {pending ? text.pending : text.submit}
        </Button>
      </form>

      <p className="text-center text-sm text-muted">
        {text.switchPrompt}{" "}
        <Link href={switchHref} className="font-semibold text-blue underline-offset-4 hover:underline">{text.switchLink}</Link>
      </p>
    </div>
  );
}
