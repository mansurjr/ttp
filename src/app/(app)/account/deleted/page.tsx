// After "Delete my account" (spec 7.5): a plain confirmation. The session is already gone.
import type { Metadata } from "next";
import Link from "next/link";
import { FormMessage } from "@/components/account/fields";
import { SmallCard } from "@/components/account/small-card";
import { ACCOUNT_BUTTON } from "@/components/account/styles";
import { accountText as a } from "@/content/account";

export const metadata: Metadata = { title: a.meta.deleted, robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <SmallCard titleId="deleted-title" title={a.deleted.title} art="shield">
      <FormMessage tone="ok">{a.deleted.text}</FormMessage>
      <Link href="/" className={ACCOUNT_BUTTON.primaryWide}>{a.deleted.home}</Link>
    </SmallCard>
  );
}
