// Asks the sign-in server whether new emails must be confirmed with a link (spec F2, 7.5). Server only.
// While GoTrue runs with MAILER_AUTOCONFIRM on, "confirmed" proves nothing, so the reminder run sends nothing.
import "server-only";
import { AUTH_SETTINGS_TIMEOUT_MS } from "@/config/auth";
import { signupsCheckEmail } from "@/logic/email-trust";

/** True only when the sign-in server answers and says new emails must be confirmed. Read fresh on every run. */
export async function signupsConfirmEmail(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const response = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(AUTH_SETTINGS_TIMEOUT_MS),
    });
    if (!response.ok) return false;
    return signupsCheckEmail(await response.json());
  } catch {
    return false;
  }
}
