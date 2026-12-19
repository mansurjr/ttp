"use client";
// One button that stops reminder emails. The page shows the email only masked (a***@g***.com).
// A plain form post, so it works before the page's JavaScript has loaded too.
import Link from "next/link";
import { useActionState } from "react";
import { stopReminderEmails, type StopState } from "@/app/(app)/unsubscribe/actions";
import { accountText } from "@/content/account";
import { FormMessage, PendingIcon } from "./fields";
import { ACCOUNT_BUTTON } from "./styles";

const u = accountText.unsubscribe;

export function UnsubscribeForm({ token, maskedEmail }: { token: string; maskedEmail: string }) {
  const [state, formAction, pending] = useActionState<StopState, FormData>(stopReminderEmails, { status: "idle" });

  if (state.status === "done") {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage tone="ok">{u.done(maskedEmail)}</FormMessage>
        <p className="text-sm text-muted">{u.turnOnAgain}</p>
        <Link href="/account" className={ACCOUNT_BUTTON.link}>{u.toAccount}</Link>
      </div>
    );
  }

  if (state.status === "invalid") return <FormMessage tone="bad">{u.invalid}</FormMessage>;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm text-ink">{u.ask(maskedEmail)}</p>
      {state.status === "failed" ? <FormMessage tone="bad">{u.failed}</FormMessage> : null}
      <button type="submit" disabled={pending} aria-busy={pending} className={ACCOUNT_BUTTON.primaryWide}>
        {pending ? <PendingIcon /> : null}
        {pending ? u.pending : u.submit}
      </button>
    </form>
  );
}
