// The sign-in server's public settings, for the Google check (spec F2, 7.5). Server only.
import "server-only";
import { AUTH_SETTINGS_CACHE_SECONDS, AUTH_SETTINGS_TIMEOUT_MS, GOOGLE_AUTH_ON } from "@/config/auth";
import { googleSignInAllowed } from "@/logic/auth-form";

/**
 * True only when NEXT_PUBLIC_GOOGLE_AUTH is "on" AND the sign-in server has Google on with email confirmation
 * required. Anything else, including no answer, keeps Google hidden, so a half-done setup cannot open a way in.
 */
export async function googleSignInReady(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!GOOGLE_AUTH_ON || !url || !key) return false;
  try {
    const response = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      next: { revalidate: AUTH_SETTINGS_CACHE_SECONDS },
      signal: AbortSignal.timeout(AUTH_SETTINGS_TIMEOUT_MS),
    });
    if (!response.ok) return false;
    const settings: unknown = await response.json();
    return googleSignInAllowed(settings);
  } catch {
    return false;
  }
}
