// Create an account (spec F2). A demo or "Build my plan" visitor keeps their plan: the same user gets an email.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { authText as a } from "@/content/auth";
import { getAccount } from "@/lib/supabase/account";
import { googleSignInReady } from "@/lib/supabase/auth-settings";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/logic/auth-form";

export const metadata: Metadata = { title: a.meta.signUp };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const account = await getAccount();
  if (account && !account.anonymous) redirect(next);

  let keepPlan = false;
  if (account) {
    const db = await createClient();
    const { data: profile } = await db.from("profiles").select("id").eq("user_id", account.id).maybeSingle();
    keepPlan = profile != null;
  }
  return <AuthForm mode="signup" next={next} keepPlan={keepPlan} google={await googleSignInReady()} />;
}
