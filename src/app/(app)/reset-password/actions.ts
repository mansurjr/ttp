"use server";
// Set a new password after opening a reset link (spec F2, P1). The student's ID comes from the session (spec 6.3).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { allowTry } from "@/app/(app)/account/guards";
import { AFTER_SIGN_IN } from "@/config/auth";
import { accountText } from "@/content/account";
import { createClient } from "@/lib/supabase/server";
import { parseNewPassword } from "@/logic/password-form";
import { readResetVisitor } from "./session";

export interface ResetState {
  errors: Record<string, string>;
  /** The reset session is gone (old link, or signed out in another tab): the page shows "get a new link". */
  expired?: boolean;
}

const e = accountText.errors;

export async function setNewPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = parseNewPassword({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.ok) return { errors: parsed.errors };

  const visitor = await readResetVisitor();
  if (visitor.kind !== "reset") return { errors: {}, expired: true };
  if (!(await allowTry("reset", { userId: visitor.userId }))) return { errors: { form: e.tooManyTries } };

  const db = await createClient();
  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { errors: { password: e.sameAsCurrent } };
    if (error.code === "weak_password") return { errors: { password: e.weakPassword } };
    if (error.status === 429) return { errors: { form: e.tooManyTries } };
    if (error.status === 401 || error.code === "session_not_found") return { errors: {}, expired: true };
    console.error("[reset-password] update failed:", error.code ?? error.status ?? "unknown");
    return { errors: { form: e.generic } };
  }
  // Invalidate any sessions still active on other devices after a password reset.
  await db.auth.signOut({ scope: "others" }).catch(() => {});
  revalidatePath("/", "layout");
  redirect(AFTER_SIGN_IN);
}
