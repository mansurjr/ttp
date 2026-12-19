"use server";
// Sign-in, sign-up and Google (spec F2). The student's ID always comes from the session (spec 6.3).
// Errors from the sign-in server are mapped to plain messages; its own text never reaches the page (spec 7.5).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { siteOrigin } from "@/app/(app)/account/guards";
import { AFTER_SIGN_IN, AUTH_RATE_LIMIT, AUTH_RATE_LIMIT_PER_EMAIL, AUTH_RATE_LIMIT_PER_VISITOR } from "@/config/auth";
import { authText } from "@/content/auth";
import { checkRateLimit, requestVisitorIp } from "@/lib/rate-limit";
import { googleSignInReady } from "@/lib/supabase/auth-settings";
import { createClient } from "@/lib/supabase/server";
import { authErrorKey, authPageFrom, parseSignIn, parseSignUp, safeNextPath } from "@/logic/auth-form";
import { welcomeAfterResponse, welcomeMayBeOwed } from "@/services/welcome";

export interface AuthFormState {
  errors: Record<string, string>;
}

const e = authText.errors;
const FIELDS = ["email", "password", "firstName", "next"] as const;

function readForm(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of FIELDS) {
    const value = formData.get(key);
    if (typeof value === "string") values[key] = value;
  }
  return values;
}

/** A weak password or a bad email belongs under its field; everything else is a message for the whole form. */
function failure(error: { code?: string; status?: number }): AuthFormState {
  const key = authErrorKey(error);
  if (key === "weakPassword") return { errors: { password: e.weakPassword } };
  if (key === "emailInvalid") return { errors: { email: e.emailInvalid } };
  return { errors: { form: e[key] } };
}

async function allowAuthTry(kind: "signin" | "signup", email: string): Promise<boolean> {
  const visitor = await requestVisitorIp();
  return checkRateLimit(kind, [
    { key: `ve|${visitor}|${email}`, limit: AUTH_RATE_LIMIT },
    { key: `e|${email}`, limit: AUTH_RATE_LIMIT_PER_EMAIL },
    { key: `v|${visitor}`, limit: AUTH_RATE_LIMIT_PER_VISITOR },
  ]).allowed;
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = readForm(formData);
  const parsed = parseSignIn(values);
  if (!parsed.ok) return { errors: parsed.errors };
  if (!(await allowAuthTry("signin", parsed.data.email))) return { errors: { form: e.tooManyTries } };

  const db = await createClient();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return failure(error);
  // Retry welcome email on sign-in if an earlier attempt was skipped (e.g. while SMTP was being configured).
  if (data.user && welcomeMayBeOwed(data.user, new Date())) welcomeAfterResponse(data.user.id, await siteOrigin());
  revalidatePath("/", "layout");
  redirect(safeNextPath(values.next));
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = readForm(formData);
  const parsed = parseSignUp(values);
  if (!parsed.ok) return { errors: parsed.errors };
  const { email, password, firstName } = parsed.data;
  if (!(await allowAuthTry("signup", email))) return { errors: { form: e.tooManyTries } };

  // Brand-new sign-ups without a specific next link go straight to /start to build their plan.
  const explicitNext = values.next && values.next !== AFTER_SIGN_IN ? safeNextPath(values.next) : null;
  const metadata = firstName ? { first_name: firstName } : undefined;

  const db = await createClient();
  const { data: current } = await db.auth.getUser();
  const user = current.user;
  if (user && !user.is_anonymous) redirect(explicitNext ?? AFTER_SIGN_IN);

  let target = explicitNext ?? "/start";
  if (user) {
    // Legacy anonymous session upgrade: attach email + password to keep any saved profile.
    const { data: updated, error } = await db.auth.updateUser({ email, password, ...(metadata ? { data: metadata } : {}) });
    if (error) return failure(error);
    if (updated.user?.email !== email) return { errors: { form: e.confirmEmail } };
    await db.auth.refreshSession();
    if (firstName) {
      await db.from("profiles").update({ first_name: firstName }).eq("user_id", user.id).eq("is_demo_copy", false).is("first_name", null);
    }
    if (!explicitNext) {
      const { data: hasProfile } = await db.from("profiles").select("id").eq("user_id", user.id).maybeSingle();
      if (hasProfile) target = AFTER_SIGN_IN;
    }
  } else {
    const { data, error } = await db.auth.signUp({ email, password, ...(metadata ? { options: { data: metadata } } : {}) });
    if (error) return failure(error);
    if (!data.session) return { errors: { form: e.confirmEmail } };
  }
  revalidatePath("/", "layout");
  redirect(target);
}

/** "Continue with Google": the sign-in server sends the student to Google, then back to /auth/callback. */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const next = safeNextPath(formData.get("next"));
  const page = authPageFrom(formData.get("from"));
  const back = (error: string) => `/${page}?error=${error}${next === AFTER_SIGN_IN ? "" : `&next=${encodeURIComponent(next)}`}`;
  if (!(await googleSignInReady())) redirect(back("google_off"));

  // Prefer SITE_URL in production so Host/X-Forwarded-Host headers cannot alter the OAuth return URL.
  const origin = await siteOrigin();
  if (!origin) redirect(back("oauth"));

  const db = await createClient();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect(back("oauth"));
  redirect(data.url);
}
