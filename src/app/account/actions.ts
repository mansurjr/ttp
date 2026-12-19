"use server";
// Account page actions (spec F2, 7.5): email switches, change password, delete my account.
// The student's ID always comes from the session, never from the form (spec 6.3).
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { accountText } from "@/content/account";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { canReceiveEmail, mailUserFrom } from "@/logic/email-trust";
import { isDeleteConfirmed, parseChangePassword, parseEmailSetting } from "@/logic/password-form";
import { saveEmailSetting as saveSetting } from "./email-settings";
import { allowTry } from "./guards";

const e = accountText.errors;

export type SettingResult = { success: true; data: { setting: string; on: boolean }; error: null } | { success: false; data: null; error: string };

/** One email switch on the Account page. Only a signed-in student with a real, proven email can turn one on. */
export async function saveEmailSetting(input: unknown): Promise<SettingResult> {
  const parsed = parseEmailSetting(input);
  if (!parsed) return { success: false, data: null, error: accountText.emails.saveFailed };
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user || user.is_anonymous || !user.email) return { success: false, data: null, error: e.signInAgain };
  // The same rule as the reminder run, so a switch that is on always means mail can go out (src/logic/email-trust.ts).
  if (parsed.on && !canReceiveEmail(mailUserFrom(user))) {
    return { success: false, data: null, error: user.email_confirmed_at ? accountText.emails.notChecked : accountText.emails.confirmFirst };
  }

  const saved = await saveSetting(db, user.id, parsed.setting, parsed.on);
  if (saved === "missing") return { success: false, data: null, error: accountText.emails.notReady };
  if (saved === "failed") return { success: false, data: null, error: accountText.emails.saveFailed };
  return { success: true, data: parsed, error: null };
}

export interface PasswordState {
  errors: Record<string, string>;
  done?: boolean;
}

/** A client that keeps no session, so checking the current password does not touch this browser's sign-in. */
function checkingClient() {
  return createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Change password: the current one is checked first, so a borrowed open session cannot lock the student out. */
export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const parsed = parseChangePassword({ current: formData.get("current"), password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.ok) return { errors: parsed.errors };

  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user || user.is_anonymous || !user.email) return { errors: { form: e.signInAgain } };
  if (!(await allowTry("change", { userId: user.id }))) return { errors: { form: e.tooManyTries } };

  const check = checkingClient();
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (wrong) {
    if (wrong.code === "invalid_credentials") return { errors: { current: e.wrongCurrent } };
    if (wrong.status === 429) return { errors: { form: e.tooManyTries } };
    console.error("[account] password check failed:", wrong.code ?? wrong.status ?? "unknown");
    return { errors: { form: e.generic } };
  }
  // The check opened a second session on the sign-in server. Close it at once.
  await check.auth.signOut({ scope: "local" });

  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) {
    // The sign-in server's own text never reaches the page (spec 7.5).
    if (error.code === "same_password") return { errors: { password: e.sameAsCurrent } };
    if (error.code === "weak_password") return { errors: { password: e.weakPassword } };
    if (error.status === 429) return { errors: { form: e.tooManyTries } };
    console.error("[account] password change failed:", error.code ?? error.status ?? "unknown");
    return { errors: { form: e.generic } };
  }
  return { errors: {}, done: true };
}

export interface DeleteState {
  errors: Record<string, string>;
}

/**
 * "Delete my account" really deletes everything (spec 7.5). Deleting the sign-in user removes the profile, and the
 * profile removes every private row (scores, lists, essays and versions, checks, reports, plans, tasks) through
 * ON DELETE CASCADE in supabase/migrations/0002. Email settings and the email log hang off the user the same way (0009).
 * Supabase Auth's own audit log keeps the email of every sign-in and is not linked to the user, so it is cleaned next.
 */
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
  // The audit rows of users who no longer exist (public.forget_deleted_auth_users in 0009). The account is already
  // gone if this fails; the next delete cleans these rows too.
  const { error: auditError } = await admin.rpc("forget_deleted_auth_users");
  if (auditError) console.error("[account] audit log not cleaned:", auditError.code ?? "unknown");
  // The server already forgot the user; this clears the session cookies in this browser.
  await db.auth.signOut({ scope: "local" });
  redirect("/account/deleted");
}
