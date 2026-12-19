// Who is on the new-password page: someone who just opened a reset link, someone signed in the normal way,
// or nobody. Only the first may set a password without the current one (spec 7.5).
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isResetSession } from "@/logic/password-form";

export type ResetVisitor = { kind: "reset"; userId: string } | { kind: "signedIn" } | { kind: "none" };

export async function readResetVisitor(): Promise<ResetVisitor> {
  // Before Supabase is connected (.env.local is empty), pages still load.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return { kind: "none" };
  const db = await createClient();
  // getClaims checks the token with the sign-in server; the session cookie alone is not trusted.
  const { data, error } = await db.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub || claims.is_anonymous) return { kind: "none" };
  return isResetSession(claims.amr, Math.floor(Date.now() / 1000)) ? { kind: "reset", userId: claims.sub } : { kind: "signedIn" };
}
