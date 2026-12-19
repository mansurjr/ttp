// The admin check for pages, Server Functions and Route Handlers (user decision, 20 Dec 2026; not in spec v4.0).
// Server only: the lists come from server settings and the user from the session, never from the request.
// The rules are in src/logic/admin-access.ts.
import "server-only";
import type { User } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { devPreviewOn, isAdminUser, parseAdminList } from "@/logic/admin-access";
import { createClient } from "./supabase/server";

/** Written as process.env.NODE_ENV so the production build fixes it to "production". */
function previewOn(): boolean {
  return devPreviewOn({ nodeEnv: process.env.NODE_ENV, flag: process.env.ADMIN_DEV_PREVIEW });
}

/** True for a listed admin, or for anyone in the local dev preview. Cheap: no network call. */
export function isAdmin(user: User | null | undefined): boolean {
  if (previewOn()) return true;
  return isAdminUser(user, parseAdminList({ ADMIN_USER_IDS: process.env.ADMIN_USER_IDS, ADMIN_GOOGLE_EMAILS: process.env.ADMIN_GOOGLE_EMAILS }));
}

export interface AdminSession {
  /** Null only in the dev preview without a sign-in. */
  user: User | null;
  preview: boolean;
}

/**
 * For every admin page, Server Function and Route Handler: the signed-in admin, or a 404 for everyone else,
 * so the panel's address does not even show that it exists.
 */
export async function requireAdmin(): Promise<AdminSession> {
  if (previewOn()) return { user: null, preview: true };
  // Before Supabase is connected (.env.local is empty), nobody can be checked, so nobody gets in.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) notFound();
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user || !isAdmin(data.user)) notFound();
  return { user: data.user, preview: false };
}
