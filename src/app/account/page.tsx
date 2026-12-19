// Account (spec F2, 7.5): the student's email, the emails we send (opt-in), password, and "Delete my account".
// Only for a real account: demo and "Build my plan" visitors are asked to create one first.
import type { User } from "@supabase/supabase-js";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountSkeleton } from "@/components/account/account-skeleton";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { DeleteAccount } from "@/components/account/delete-account";
import { EmailSwitches } from "@/components/account/email-switches";
import { FormMessage } from "@/components/account/fields";
import { Icon, icons } from "@/components/ui/icons";
import { PageHeader, Panel, SectionTitle, Stat } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { accountText as a } from "@/content/account";
import { createClient } from "@/lib/supabase/server";
import { canReceiveEmail, mailUserFrom } from "@/logic/email-trust";
import { loadEmailSettings } from "./email-settings";

export const metadata: Metadata = { title: a.meta.account };

const HERE = encodeURIComponent("/account");

// The sign-in check runs before anything streams, so a visitor without an account gets a real redirect.
export default async function AccountPage() {
  // Before Supabase is connected (.env.local is empty), there is no account to show.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) redirect(`/signin?next=${HERE}`);
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user) redirect(`/signin?next=${HERE}`);
  if (user.is_anonymous || !user.email) redirect(`/signup?next=${HERE}`);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={a.page.title} tip={a.page.tip} />
      <Suspense fallback={<AccountLoading />}>
        <AccountPanels user={user} email={user.email} />
      </Suspense>
    </div>
  );
}

function AccountLoading() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">{a.loading}</p>
      <AccountSkeleton />
    </div>
  );
}

async function AccountPanels({ user, email }: { user: User; email: string }) {
  const db = await createClient();
  const confirmed = Boolean(user.email_confirmed_at);
  // Confirmed by a link we sent (or by Google). An email confirmed without a link cannot get our mail.
  const canEmail = canReceiveEmail(mailUserFrom(user));
  const providers: unknown = user.app_metadata?.providers;
  // Someone who only ever signed in with Google has no password to change.
  const hasPassword = !Array.isArray(providers) || providers.includes("email");
  const settings = await loadEmailSettings(db, user.id);

  return (
    <div className="flex flex-col gap-6">
      <Panel labelledBy="account-email" className="flex flex-col gap-4">
        <SectionTitle id="account-email" title={a.email.title} />
        <dl className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <Stat label={a.email.label} value={<span className="break-all">{email}</span>} size="medium" />
          <div className="shrink-0">
            <Badge tone={confirmed ? "ok" : "warn"}>{confirmed ? a.email.confirmed : a.email.notConfirmed}</Badge>
          </div>
        </dl>
        {!confirmed ? <p className="text-sm text-muted">{a.email.notConfirmedHint}</p> : null}
        {user.new_email ? (
          <p className="flex items-start gap-2 text-sm text-muted">
            <Icon icon={icons.info} size={16} className="mt-0.5 text-info" />
            <span className="min-w-0 break-words">{a.email.changePending(user.new_email)}</span>
          </p>
        ) : null}
      </Panel>

      <Panel labelledBy="account-emails" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <SectionTitle id="account-emails" title={a.emails.title} />
          <p className="text-sm text-muted">{a.emails.intro}</p>
        </div>
        {settings === "missing" ? (
          <FormMessage tone="info">{a.emails.notReady}</FormMessage>
        ) : settings === "failed" ? (
          <FormMessage tone="bad">{a.emails.loadFailed}</FormMessage>
        ) : (
          <>
            {!confirmed ? <FormMessage tone="info">{a.emails.confirmFirst}</FormMessage> : null}
            {confirmed && !canEmail ? <FormMessage tone="info">{a.emails.notChecked}</FormMessage> : null}
            <EmailSwitches initial={settings} canTurnOn={canEmail} />
          </>
        )}
      </Panel>

      <Panel labelledBy="account-password" className="flex flex-col gap-4">
        <SectionTitle id="account-password" title={a.password.title} />
        {hasPassword ? <ChangePasswordForm /> : <p className="text-sm text-muted">{a.password.noPassword}</p>}
      </Panel>

      <Panel labelledBy="account-delete" className="flex flex-col gap-4">
        <h2 id="account-delete" className="flex items-center gap-2 font-display text-xl font-semibold text-bad">
          <Icon icon={icons.warning} size={20} />
          {a.delete.title}
        </h2>
        <DeleteAccount />
      </Panel>
    </div>
  );
}
