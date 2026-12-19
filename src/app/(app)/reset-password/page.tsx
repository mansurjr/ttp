// New password after a reset link (spec F2, P1). The link signs the student in through /auth/callback; only such a
// fresh session may set a password here without the current one. Anyone else is sent the right way (spec 7.5).
import type { Metadata } from "next";
import Link from "next/link";
import { FormMessage } from "@/components/account/fields";
import { ResetPasswordForm } from "@/components/account/reset-password-form";
import { SmallCard } from "@/components/account/small-card";
import { ACCOUNT_BUTTON } from "@/components/account/styles";
import { accountText as a } from "@/content/account";
import { readResetVisitor } from "./session";

export const metadata: Metadata = { title: a.meta.reset };

export default async function ResetPasswordPage() {
  const visitor = await readResetVisitor();

  if (visitor.kind === "reset") {
    return (
      <SmallCard titleId="reset-title" title={a.reset.title} art="key">
        <ResetPasswordForm />
      </SmallCard>
    );
  }

  if (visitor.kind === "signedIn") {
    return (
      <SmallCard titleId="reset-title" title={a.reset.signedInTitle} intro={a.reset.signedIn} art="key">
        <Link href="/account" className={ACCOUNT_BUTTON.primaryWide}>{a.reset.toAccount}</Link>
      </SmallCard>
    );
  }

  return (
    <SmallCard titleId="reset-title" title={a.reset.expiredTitle} art="key">
      <FormMessage tone="info">{a.reset.expired}</FormMessage>
      <Link href="/forgot-password" className={ACCOUNT_BUTTON.primaryWide}>{a.reset.newLink}</Link>
    </SmallCard>
  );
}
