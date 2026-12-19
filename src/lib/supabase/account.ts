// The signed-in account, for the header and the sign-in pages. Server only.
import "server-only";
import { isAdmin } from "@/lib/admin-access";
import { createClient } from "./server";

export interface Account {
  id: string;
  email: string | null;
  /** Guest ("Build my plan") visitors get an anonymous account (spec F2): signed in, but without an email. */
  anonymous: boolean;
  firstName: string | null;
  /** May open the admin panel (src/lib/admin-access.ts). Only shows the link: the panel checks again itself. */
  admin: boolean;
}

export async function getAccount(): Promise<Account | null> {
  // Before Supabase is connected (.env.local is empty), pages still load.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  const db = await createClient();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const firstName: unknown = user.user_metadata?.first_name;
  return {
    id: user.id,
    email: user.email || null,
    anonymous: user.is_anonymous === true,
    firstName: typeof firstName === "string" && firstName.trim() ? firstName.trim() : null,
    admin: await isAdmin(user),
  };
}
