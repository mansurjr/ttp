"use server";
// Server Functions shared by several screens.
import { redirect } from "next/navigation";
import { DEMO_PROFILE, DEMO_TESTS } from "@/config/demo";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** "Try with a demo student" (spec F1): a private copy for each visitor, no sign-up needed. */
export async function startDemo(): Promise<void> {
  const db = await createClient();
  const { data: existing } = await db.auth.getUser();
  let userId = existing.user?.id;
  if (!userId) {
    const { data, error } = await db.auth.signInAnonymously();
    if (error || !data.user) throw new Error("Could not start the demo. Try again.");
    userId = data.user.id;
  }

  const { data: profile } = await db.from("profiles").select("id").eq("user_id", userId).maybeSingle();
  if (!profile) {
    const { data: created, error } = await db.from("profiles").insert({ ...DEMO_PROFILE, user_id: userId }).select("id").single();
    if (error || !created) throw new Error("Could not create the demo student. Try again.");
    await db.from("test_scores").insert(DEMO_TESTS.map((test) => ({ ...test, profile_id: created.id })));
    // Count real users for the pitch (spec 1.7). No personal data.
    await createAdminClient().from("usage_events").insert({ event: "demo_started" });
  }
  redirect("/dashboard");
}

/** Ends the session on this device only. A demo copy stays until its anonymous user is cleaned up. */
export async function signOut(): Promise<void> {
  const db = await createClient();
  await db.auth.signOut({ scope: "local" });
  redirect("/");
}
