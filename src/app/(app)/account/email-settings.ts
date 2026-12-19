// Email settings rows (supabase/migrations/0009_email.sql). The Account page reads and writes the student's own
// row with their session (RLS); the stop link works without signing in, so it uses the service role, by token only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EmailSetting } from "@/logic/password-form";

const TABLE = "email_preferences";

export interface EmailSettings {
  reminders: boolean;
  digest: boolean;
}

/** Email is opt-in: with no row yet, both switches are off. */
const OFF: EmailSettings = { reminders: false, digest: false };

/** "missing": the 0009 migration is not applied yet. The page says so instead of crashing. */
function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

export async function loadEmailSettings(db: SupabaseClient, userId: string): Promise<EmailSettings | "missing" | "failed"> {
  const { data, error } = await db.from(TABLE).select("reminders, digest").eq("user_id", userId).maybeSingle();
  if (error) {
    if (isMissingTable(error)) return "missing";
    console.error("[account] email settings not loaded:", error.code ?? "unknown");
    return "failed";
  }
  if (!data) return OFF;
  return { reminders: data.reminders === true, digest: data.digest === true };
}

export async function saveEmailSetting(db: SupabaseClient, userId: string, setting: EmailSetting, on: boolean): Promise<"ok" | "missing" | "failed"> {
  // Only user_id and the two switches may be written by a student (0009 grants); the token is made by the database.
  const row: { user_id: string; reminders?: boolean; digest?: boolean } = { user_id: userId, [setting]: on };
  const { error } = await db.from(TABLE).upsert(row, { onConflict: "user_id" });
  if (!error) return "ok";
  if (isMissingTable(error)) return "missing";
  console.error("[account] email setting not saved:", error.code ?? "unknown");
  return "failed";
}

/** The service-role client, or null on a server without the key (the stop page then says "try again later"). */
function serviceClient() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return createAdminClient();
}

export type StopLink = { status: "found"; email: string | null; on: boolean } | { status: "invalid" } | { status: "missing" } | { status: "failed" };

/** What the stop link points to: whose emails (for the masked address) and whether any are still on. */
export async function findStopLink(token: string): Promise<StopLink> {
  const admin = serviceClient();
  if (!admin) return { status: "failed" };
  const { data, error } = await admin.from(TABLE).select("user_id, reminders, digest").eq("unsubscribe_token", token).maybeSingle();
  if (error) {
    if (isMissingTable(error)) return { status: "missing" };
    console.error("[unsubscribe] token lookup failed:", error.code ?? "unknown");
    return { status: "failed" };
  }
  if (!data) return { status: "invalid" };
  const { data: user } = await admin.auth.admin.getUserById(data.user_id);
  return { status: "found", email: user.user?.email ?? null, on: data.reminders === true || data.digest === true };
}

/** Turns reminders and the weekly email off for the row with this token. Running it twice changes nothing more. */
export async function stopEmails(token: string): Promise<"ok" | "invalid" | "missing" | "failed"> {
  const admin = serviceClient();
  if (!admin) return "failed";
  const { data, error } = await admin
    .from(TABLE)
    .update({ reminders: false, digest: false })
    .eq("unsubscribe_token", token)
    .select("user_id");
  if (error) {
    if (isMissingTable(error)) return "missing";
    console.error("[unsubscribe] stop failed:", error.code ?? "unknown");
    return "failed";
  }
  return data.length ? "ok" : "invalid";
}
