"use server";
// Server Functions shared by several screens.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Ends the session on this device and clears cached layout state before returning home. */
export async function signOut(): Promise<void> {
  const db = await createClient();
  await db.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/");
}
