"use server";
// Account page actions (spec F2, 7.5): email switches, change password, delete my account.
// The student's ID always comes from the session, never from the form (spec 6.3).
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountText } from "@/content/account";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { signupsConfirmEmail } from "@/lib/email/signup-check";
import { canReceiveEmail, mailUserFrom } from "@/logic/email-trust";
import { isDeleteConfirmed, parseChangePassword, parseEmailSetting } from "@/logic/password-form";
import { saveEmailSetting as saveSetting } from "./email-settings";
import { allowTry } from "./guards";

const e = accountText.errors;

type SettingResult = { success: true; data: { setting: string; on: boolean }; error: null } | { success: false; data: null; error: string };

/** One email switch on the Account page. Only a signed-in student with a real, proven email can turn one on. */
export async function saveEmailSetting(input: unknown): Promise<SettingResult> {
  const parsed = parseEmailSetting(input);
  if (!parsed) return { success: false, data: null, error: accountText.emails.saveFailed };
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user || user.is_anonymous || !user.email) return { success: false, data: null, error: e.signInAgain };
  if (!checkRateLimit("account-email-setting", [{ key: `u|${user.id}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { success: false, data: null, error: e.tooManyTries };
  }
  if (parsed.on && !canReceiveEmail(mailUserFrom(user))) {
    return { success: false, data: null, error: user.email_confirmed_at ? accountText.emails.notChecked : accountText.emails.confirmFirst };
  }

  const saved = await saveSetting(db, user.id, parsed.setting, parsed.on);
  if (saved === "missing") return { success: false, data: null, error: accountText.emails.notReady };
  if (saved === "failed") return { success: false, data: null, error: accountText.emails.saveFailed };
  return { success: true, data: parsed, error: null };
}

export type VerifyEmailResult =
  | { success: true; data: { status: "sent" | "already_verified" | "unavailable"; message: string }; error: null }
  | { success: false; data: null; error: string };

/** Sends an inbox verification link when sign-in email verification is enabled on the auth server. */
export async function requestEmailVerification(): Promise<VerifyEmailResult> {
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user || user.is_anonymous || !user.email) return { success: false, data: null, error: e.signInAgain };
  if (!checkRateLimit("account-verify-email", [{ key: `u|${user.id}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { success: false, data: null, error: e.tooManyTries };
  }
  if (canReceiveEmail(mailUserFrom(user))) {
    return { success: true, data: { status: "already_verified", message: accountText.email.confirmed }, error: null };
  }
  const canConfirm = await signupsConfirmEmail();
  if (!canConfirm || user.email_confirmed_at) {
    // When MAILER_AUTOCONFIRM is on (or the address was already auto-confirmed without a link), resend cannot send a signup link.
    return { success: true, data: { status: "unavailable", message: accountText.email.verifyUnavailable }, error: null };
  }
  const { error } = await db.auth.resend({ type: "signup", email: user.email });
  if (error) {
    if (error.status === 429) return { success: false, data: null, error: e.tooManyTries };
    console.error("[account] email verification resend failed:", error.code ?? error.status ?? "unknown");
    return { success: false, data: null, error: accountText.email.verifyFailed };
  }
  return { success: true, data: { status: "sent", message: accountText.email.verifySent }, error: null };
}

export interface PasswordState {
  errors: Record<string, string>;
  done?: boolean;
}

/** Change password: verifies current password first, then revokes other devices' sessions on success. */
export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const parsed = parseChangePassword({ current: formData.get("current"), password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.ok) return { errors: parsed.errors };

  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user || user.is_anonymous || !user.email) return { errors: { form: e.signInAgain } };
  if (!(await allowTry("change", { userId: user.id }))) return { errors: { form: e.tooManyTries } };

  // Stateless client so verifying the current password never overwrites this browser's session cookies.
  const check = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (wrong) {
    if (wrong.code === "invalid_credentials") return { errors: { current: e.wrongCurrent } };
    if (wrong.status === 429) return { errors: { form: e.tooManyTries } };
    console.error("[account] password check failed:", wrong.code ?? wrong.status ?? "unknown");
    return { errors: { form: e.generic } };
  }
  await check.auth.signOut({ scope: "local" });

  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { errors: { password: e.sameAsCurrent } };
    if (error.code === "weak_password") return { errors: { password: e.weakPassword } };
    if (error.status === 429) return { errors: { form: e.tooManyTries } };
    console.error("[account] password change failed:", error.code ?? error.status ?? "unknown");
    return { errors: { form: e.generic } };
  }
  // Sign out other devices while keeping this browser signed in.
  await db.auth.signOut({ scope: "others" }).catch(() => {});
  return { errors: {}, done: true };
}

export interface DeleteState {
  errors: Record<string, string>;
}

/** Permanently deletes the auth user (cascading all private rows) and scrubs orphaned GoTrue audit entries. */
export async function deleteAccount(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  if (!isDeleteConfirmed(formData.get("confirm"), accountText.delete.word)) {
    return { errors: { confirm: e.confirmWord(accountText.delete.word) } };
  }
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user) return { errors: { form: e.signInAgain } };
  if (!(await allowTry("delete", { userId: user.id }))) return { errors: { form: e.tooManyTries } };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account] delete failed:", error.code ?? error.status ?? "unknown");
    return { errors: { form: e.deleteFailed } };
  }
  const { error: auditError } = await admin.rpc("forget_deleted_auth_users");
  if (auditError) console.error("[account] audit log not cleaned:", auditError.code ?? "unknown");
  await db.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/account/deleted");
}
