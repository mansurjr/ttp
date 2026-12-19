"use server";
// "Forgot your password?" (spec F2, P1). The answer is the same whether or not an account exists, and it takes the
// same time, so this page cannot be used to find out who has an account (spec 7.5).
import { after } from "next/server";
import { allowTry, siteOrigin } from "@/app/(app)/account/guards";
import { FORGOT_ANSWER_MS } from "@/config/account";
import { accountText } from "@/content/account";
import { createClient } from "@/lib/supabase/server";
import { parseResetRequest } from "@/logic/password-form";

export interface ForgotState {
  sent: boolean;
  errors: Record<string, string>;
}

const e = accountText.errors;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function requestPasswordReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const parsed = parseResetRequest({ email: formData.get("email") });
  if (!parsed.ok) return { sent: false, errors: parsed.errors };
  const { email } = parsed.data;
  if (!(await allowTry("forgot", { email }))) return { sent: false, errors: { form: e.tooManyTries } };

  const origin = await siteOrigin();
  if (!origin) return { sent: false, errors: { form: e.generic } };

  // The email's link opens /reset-password/confirm (src/emails/auth.ts). redirectTo is for GoTrue's stock template,
  // whose link comes back to /auth/callback in this browser. The client stores that one-time code check in this
  // browser's cookies before it calls the sign-in server, so it is set well before the answer below.
  const db = await createClient();
  const request = db.auth
    .resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/reset-password")}` })
    // Never tell the visitor: "no such account" and "mail not sent" look the same from outside. Log only the code.
    .then(({ error }) => {
      if (error) console.error("[forgot-password] reset email failed:", error.code ?? error.status ?? "unknown");
    })
    .catch(() => console.error("[forgot-password] reset email failed: no answer"));
  // The sign-in server sends the email before it answers, so its answer is slower for a real account. Answer after
  // a fixed time instead, and let the email finish after the response.
  after(() => request);
  await wait(FORGOT_ANSWER_MS);
  return { sent: true, errors: {} };
}
