// Sign in with email and password, or Google when it is set up (spec F2).
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { authText as a } from "@/content/auth";
import { getAccount } from "@/lib/supabase/account";
import { googleSignInReady } from "@/lib/supabase/auth-settings";
import { safeNextPath } from "@/logic/auth-form";

export const metadata: Metadata = { title: a.meta.signIn };

const ADDRESS_ERRORS: Record<string, string> = { oauth: a.errors.oauth, google_off: a.errors.googleOff, confirm: a.errors.confirm };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const account = await getAccount();
  // Already signed in with an email: nothing to do here.
  if (account && !account.anonymous) redirect(next);

  const error = typeof params.error === "string" ? ADDRESS_ERRORS[params.error] : undefined;
  return <AuthForm mode="signin" next={next} initialError={error} google={await googleSignInReady()} />;
}
