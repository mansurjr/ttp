"use server";
// Sign-in, sign-up and Google (spec F2). The student's ID always comes from the session (spec 6.3).
// Errors from the sign-in server are mapped to plain messages; its own text never reaches the page (spec 7.5).
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { siteOrigin } from "@/app/(app)/account/guards";
import { AFTER_SIGN_IN, AUTH_RATE_LIMIT, AUTH_RATE_LIMIT_PER_EMAIL, AUTH_RATE_LIMIT_PER_VISITOR } from "@/config/auth";
import { authText } from "@/content/auth";
import { googleSignInReady } from "@/lib/supabase/auth-settings";
import { createClient } from "@/lib/supabase/server";
import { authErrorKey, authPageFrom, originFromHeaders, parseSignIn, parseSignUp, safeNextPath, takeAttempts, visitorAddress } from "@/logic/auth-form";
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

// Tries per visitor and email, per email and per visitor (spec 7.5). Kept in memory: the app runs as one server
// (deploy/docker-compose.app.yml). The sign-in server has its own limits too, but it sees every request as this app.
const tries = new Map<string, number[]>();
const LIMITS = [AUTH_RATE_LIMIT, AUTH_RATE_LIMIT_PER_EMAIL, AUTH_RATE_LIMIT_PER_VISITOR] as const;

/** Drops old lists when the map grows too big: first the finished ones, then the least recently used. */
function prune(now: number) {
  if (tries.size <= AUTH_RATE_LIMIT.maxKeys) return;
  // All three limits use the same window.
  for (const [key, times] of tries) if (!times.some((time) => now - time < AUTH_RATE_LIMIT.windowMs)) tries.delete(key);
  for (const key of tries.keys()) {
    if (tries.size <= AUTH_RATE_LIMIT.maxKeys) break;
    tries.delete(key);
  }
}

async function allowTry(kind: "signin" | "signup", email: string): Promise<boolean> {
  const h = await headers();
  // Only the address nginx adds. A visitor can send any X-Real-IP or earlier X-Forwarded-For entry.
  const visitor = visitorAddress(h.get("x-forwarded-for"));
  const keys = [`${kind}|ve|${visitor}|${email}`, `${kind}|e|${email}`, `${kind}|v|${visitor}`];
  const now = Date.now();
  prune(now);
  const result = takeAttempts(keys.map((key, i) => ({ times: tries.get(key) ?? [], limit: LIMITS[i] ?? AUTH_RATE_LIMIT })), now);
  keys.forEach((key, i) => {
    // Delete, then set, so the map stays in order of last use for prune().
    tries.delete(key);
    tries.set(key, result.times[i] ?? []);
  });
  return result.allowed;
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = readForm(formData);
  const parsed = parseSignIn(values);
  if (!parsed.ok) return { errors: parsed.errors };
  if (!(await allowTry("signin", parsed.data.email))) return { errors: { form: e.tooManyTries } };

  const db = await createClient();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error) return failure(error);
  // A new account whose welcome could not be sent before (for example while SMTP was being set up) gets another try.
  if (data.user && welcomeMayBeOwed(data.user, new Date())) welcomeAfterResponse(data.user.id, await siteOrigin());
  redirect(safeNextPath(values.next));
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const values = readForm(formData);
  const parsed = parseSignUp(values);
  if (!parsed.ok) return { errors: parsed.errors };
  const { email, password, firstName } = parsed.data;
  if (!(await allowTry("signup", email))) return { errors: { form: e.tooManyTries } };
  const next = safeNextPath(values.next);
  const metadata = firstName ? { first_name: firstName } : undefined;

  const db = await createClient();
  const { data: current } = await db.auth.getUser();
  const user = current.user;
  if (user && !user.is_anonymous) redirect(next);

  if (user) {
    // A guest ("Build my plan") visitor: the same user gets an email and a password, so the plan stays.
    // Our server confirms emails at once (MAILER_AUTOCONFIRM); without that, the email waits for a confirmation.
    const { data: updated, error } = await db.auth.updateUser({ email, password, ...(metadata ? { data: metadata } : {}) });
    if (error) return failure(error);
    if (updated.user?.email !== email) return { errors: { form: e.confirmEmail } };
    // A fresh token that no longer says "anonymous". The account is already saved if this fails.
    await db.auth.refreshSession();
    // A plan built without a first name gets the one typed here. The demo student keeps its name.
    if (firstName) {
      await db.from("profiles").update({ first_name: firstName }).eq("user_id", user.id).eq("is_demo_copy", false).is("first_name", null);
    }
  } else {
    const { data, error } = await db.auth.signUp({ email, password, ...(metadata ? { options: { data: metadata } } : {}) });
    if (error) return failure(error);
    if (!data.session) return { errors: { form: e.confirmEmail } };
  }
  redirect(next);
}

/** "Continue with Google": the sign-in server sends the student to Google, then back to /auth/callback. */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const next = safeNextPath(formData.get("next"));
  // An error goes back to the page the button was on, with a plain message there.
  const page = authPageFrom(formData.get("from"));
  const back = (error: string) => `/${page}?error=${error}${next === AFTER_SIGN_IN ? "" : `&next=${encodeURIComponent(next)}`}`;
  // The button is always shown (user decision, 19 Dec 2026), but Google stays off unless the flag is on
  // AND the sign-in server requires email confirmation (see googleSignInAllowed).
  if (!(await googleSignInReady())) redirect(back("google_off"));

  // The return address is built from the request headers, never from the form.
  const h = await headers();
  const origin = originFromHeaders({ host: h.get("host"), forwardedHost: h.get("x-forwarded-host"), forwardedProto: h.get("x-forwarded-proto") });
  if (!origin) redirect(back("oauth"));

  const db = await createClient();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect(back("oauth"));
  redirect(data.url);
}
