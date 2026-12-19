// "Forgot your password?" (spec F2, P1): ask for a reset link by email. Works signed out.
import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/account/forgot-password-form";
import { SmallCard } from "@/components/account/small-card";
import { AFTER_SIGN_IN } from "@/config/auth";
import { accountText as a } from "@/content/account";
import { safeNextPath } from "@/logic/auth-form";

export const metadata: Metadata = { title: a.meta.forgot };

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // "Back to sign in" keeps the page the student was going to. Only a same-site path is kept.
  const next = safeNextPath((await searchParams).next);
  const signInHref = next === AFTER_SIGN_IN ? "/signin" : `/signin?next=${encodeURIComponent(next)}`;
  return (
    <SmallCard titleId="forgot-title" title={a.forgot.title} intro={a.forgot.intro}>
      <ForgotPasswordForm signInHref={signInHref} />
    </SmallCard>
  );
}
