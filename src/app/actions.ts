"use server";
// Server Functions shared by several screens.
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Ends the session on this device only. An anonymous plan stays until its user is cleaned up. */
export async function signOut(): Promise<void> {
  const db = await createClient();
  await db.auth.signOut({ scope: "local" });
  redirect("/");
}
