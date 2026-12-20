"use client";
// "Continue with Google" (spec F2, P1): a white button with the Google "G", as Google's own guidelines show it.
// Its own small form, so it never sends the email or password fields.
import { useFormStatus } from "react-dom";
import { signInWithGoogle } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { HiddenField } from "@/components/ui/field";
import { Icon, icons } from "@/components/ui/icons";
import { authText } from "@/content/auth";
import { AUTH_BUTTON } from "./styles";

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    // aria-disabled, not disabled, so keyboard focus stays on the button while Google opens.
    <Button
      type="submit"
      variant="unstyled"
      aria-disabled={pending}
      aria-busy={pending}
      onClick={(event) => {
        if (pending) event.preventDefault();
      }}
      className={AUTH_BUTTON.google}
    >
      {pending ? <Icon icon={icons.working} size={18} className="text-muted" /> : <GoogleMark />}
      {pending ? authText.google.pending : authText.google.button}
    </Button>
  );
}

export function GoogleButton({ next, from, note }: { next: string; from: "signin" | "signup"; note?: string }) {
  return (
    <form action={signInWithGoogle} className="flex flex-col gap-2">
      <HiddenField name="next" value={next} />
      <HiddenField name="from" value={from} />
      <Submit />
      {note ? <p className="text-sm text-muted">{note}</p> : null}
    </form>
  );
}
