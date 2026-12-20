"use client";
// One button that stops reminder emails. The page shows the email only masked (a***@g***.com).
// A plain form post, so it works before the page's JavaScript has loaded too.
import Link from "next/link";
import { useActionState } from "react";
import { stopReminderEmails, type StopState } from "@/app/(app)/unsubscribe/actions";
import { Button } from "@/components/ui/button";
import { HiddenField } from "@/components/ui/field";
import { accountText } from "@/content/account";
import { FormMessage, PendingIcon } from "./fields";
import { focusOnShow } from "./form-focus";
import { ACCOUNT_BUTTON } from "./styles";

const u = accountText.unsubscribe;

export function UnsubscribeForm({ token, maskedEmail }: { token: string; maskedEmail: string }) {
  const [state, formAction, pending] = useActionState<StopState, FormData>(stopReminderEmails, { status: "idle" });

  if (state.status === "done") {
    return (
      <div ref={focusOnShow} tabIndex={-1} data-no-focus-ring className="flex flex-col gap-4 outline-none">
        <FormMessage tone="ok">{u.done(maskedEmail)}</FormMessage>
        <Link href="/account" className={ACCOUNT_BUTTON.link}>{u.toAccount}</Link>
      </div>
    );
  }

  if (state.status === "invalid") {
    return (
      <div ref={focusOnShow} tabIndex={-1} data-no-focus-ring className="outline-none">
        <FormMessage tone="bad">{u.invalid}</FormMessage>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <HiddenField name="token" value={token} />
      <p className="text-sm text-ink">{u.ask(maskedEmail)}</p>
      {state.status === "failed" ? <FormMessage tone="bad">{u.failed}</FormMessage> : null}
      {/* aria-disabled, not disabled, so keyboard focus stays on the button while it sends. */}
      <Button
        type="submit"
        variant="unstyled"
        aria-disabled={pending}
        aria-busy={pending}
        onClick={(event) => {
          if (pending) event.preventDefault();
        }}
        className={ACCOUNT_BUTTON.primaryWide}
      >
        {pending ? <PendingIcon /> : null}
        {pending ? u.pending : u.submit}
      </Button>
    </form>
  );
}
