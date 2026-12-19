"use server";
// Saves the "Build my plan" form (spec F3). Requires a real signed-in account; rate-limited per user.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { startText } from "@/content/start";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parseProfileForm, toProfileRows } from "@/logic/profile-form";
import { loadBudgetCurrencies } from "@/services/profile-form";
import { visitorHash } from "@/services/tracking";

export interface SaveProfileState {
  errors: Record<string, string>;
  values: Record<string, string | string[]>;
}

const LIST_FIELDS = ["wantedCountries", "avoidedCountries"];

export async function saveProfile(_prev: SaveProfileState, formData: FormData): Promise<SaveProfileState> {
  // Read form fields; multi-select country fields keep all submitted values as arrays.
  const values: Record<string, string | string[]> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$ACTION")) continue;
    values[key] = LIST_FIELDS.includes(key) ? formData.getAll(key).map(String).filter(Boolean) : String(formData.get(key) ?? "");
  }
  for (const key of LIST_FIELDS) values[key] ??= [];

  const db = await createClient();
  const { data: auth } = await db.auth.getUser();
  const user = auth.user;
  if (!user || user.is_anonymous || !user.email) {
    return { errors: { form: startText.errors.signInRequired }, values };
  }
  if (!checkRateLimit("save-profile", [{ key: `u|${user.id}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { errors: { form: startText.errors.generic }, values };
  }

  const parsed = parseProfileForm(values, await loadBudgetCurrencies());
  if (!parsed.ok) return { errors: parsed.errors, values };

  const { profile, tests } = toProfileRows(parsed.data);
  const { data: existing } = await db.from("profiles").select("id").eq("user_id", user.id).maybeSingle();
  const saved = existing
    ? await db.from("profiles").update(profile).eq("id", existing.id).select("id").single()
    : await db.from("profiles").insert({ ...profile, user_id: user.id }).select("id").single();
  if (saved.error || !saved.data) return { errors: { form: startText.errors.generic }, values };

  const profileId = saved.data.id;
  await db.from("test_scores").delete().eq("profile_id", profileId);
  const { error: testError } = await db.from("test_scores").insert(tests.map((test) => ({ ...test, profile_id: profileId })));
  if (testError) return { errors: { form: startText.errors.generic }, values };

  if (!existing) {
    await createAdminClient().from("usage_events").insert({ event: "onboarding_done", visitor: visitorHash(user.id) || null });
  }
  revalidatePath("/", "layout");
  redirect("/dashboard");
}
