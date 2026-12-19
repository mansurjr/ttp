// /unsubscribe?token=...: the stop link in every reminder email (spec 7.5). Opening the page changes nothing
// (mail scanners open links too); the student presses one button. The email is shown only masked.
import type { Metadata } from "next";
import Link from "next/link";
import { FormMessage } from "@/components/account/fields";
import { SmallCard } from "@/components/account/small-card";
import { ACCOUNT_BUTTON } from "@/components/account/styles";
import { UnsubscribeForm } from "@/components/account/unsubscribe-form";
import { accountText as a } from "@/content/account";
import { findStopLink } from "@/app/(app)/account/email-settings";
import { maskEmail, parseUnsubscribeToken } from "@/logic/password-form";

const u = a.unsubscribe;
const TITLE_ID = "unsubscribe-title";

export const metadata: Metadata = { title: a.meta.unsubscribe, robots: { index: false } };

function Invalid() {
  return (
    <SmallCard titleId={TITLE_ID} title={u.invalidTitle}>
      <FormMessage tone="bad">{u.invalid}</FormMessage>
      <Link href="/" className={ACCOUNT_BUTTON.primaryWide}>{u.home}</Link>
    </SmallCard>
  );
}

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const token = parseUnsubscribeToken((await searchParams).token);
  if (!token) return <Invalid />;

  const link = await findStopLink(token);
  if (link.status === "invalid") return <Invalid />;
  if (link.status !== "found") {
    return (
      <SmallCard titleId={TITLE_ID} title={u.title}>
        <FormMessage tone="bad">{u.failed}</FormMessage>
        <Link href="/" className={ACCOUNT_BUTTON.primaryWide}>{u.home}</Link>
      </SmallCard>
    );
  }

  const masked = maskEmail(link.email);
  if (!link.on) {
    return (
      <SmallCard titleId={TITLE_ID} title={u.title}>
        <FormMessage tone="info">{u.alreadyOff(masked)}</FormMessage>
        <p className="text-sm text-muted">{u.turnOnAgain}</p>
        <Link href="/account" className={ACCOUNT_BUTTON.link}>{u.toAccount}</Link>
      </SmallCard>
    );
  }

  return (
    <SmallCard titleId={TITLE_ID} title={u.title}>
      <UnsubscribeForm token={token} maskedEmail={masked} />
    </SmallCard>
  );
}
