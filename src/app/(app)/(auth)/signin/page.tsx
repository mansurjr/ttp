// Sign in with email and password, or Google (spec F2).
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { authText as a } from "@/content/auth";
import { getAccount } from "@/lib/supabase/account";
import { addressError, safeNextPath } from "@/logic/auth-form";

export const metadata: Metadata = { title: a.meta.signIn };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const account = await getAccount();
  // Already signed in with an email: nothing to do here.
  if (account && !account.anonymous) redirect(next);

  return <AuthForm mode="signin" next={next} initialError={addressError(params.error)} />;
}
