"use server";
// Saves the "Build my plan" form (spec F3). The student's ID always comes from the session (spec 6.3).
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parseProfileForm, toProfileRows } from "@/logic/profile-form";
import { startText } from "@/content/start";
import { loadBudgetCurrencies } from "@/services/profile-form";

export interface SaveProfileState {
  errors: Record<string, string>;
  values: Record<string, string | string[]>;
}

const LIST_FIELDS = ["wantedCountries", "avoidedCountries"];

function readForm(formData: FormData): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$ACTION")) continue;
    values[key] = LIST_FIELDS.includes(key) ? formData.getAll(key).map(String).filter(Boolean) : String(formData.get(key) ?? "");
  }
  for (const key of LIST_FIELDS) values[key] ??= [];
  return values;
}

export async function saveProfile(_prev: SaveProfileState, formData: FormData): Promise<SaveProfileState> {
  const values = readForm(formData);
  const parsed = parseProfileForm(values, await loadBudgetCurrencies());
  if (!parsed.ok) return { errors: parsed.errors, values };

  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  let userId = auth.user?.id;
  if (!userId) {
    // A private, anonymous account: the student can use the app without an email (spec F2).
    const { data, error } = await db.auth.signInAnonymously();
    if (error || !data.user) return { errors: { form: startText.errors.generic }, values };
    userId = data.user.id;
  }

  const { profile, tests } = toProfileRows(parsed.data);
  const { data: existing } = await db.from("profiles").select("id").eq("user_id", userId).maybeSingle();
  const saved = existing
    ? await db.from("profiles").update(profile).eq("id", existing.id).select("id").single()
    : await db.from("profiles").insert({ ...profile, user_id: userId }).select("id").single();
  if (saved.error || !saved.data) return { errors: { form: startText.errors.generic }, values };

  const profileId = saved.data.id;
  await db.from("test_scores").delete().eq("profile_id", profileId);
  const { error: testError } = await db.from("test_scores").insert(tests.map((test) => ({ ...test, profile_id: profileId })));
  if (testError) return { errors: { form: startText.errors.generic }, values };

  if (!existing) await createAdminClient().from("usage_events").insert({ event: "onboarding_done" });
  redirect("/dashboard");
}
