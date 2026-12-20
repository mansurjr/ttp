// The daily limit of AI application checks (spec 6.6: AI_LIMITS.applicationChecksPerDay) and the stored result.
// Server only. No new column is needed: each AI check is one row of `checks` with kind "application" (spec 7.3),
// and only the server writes checks (migration 0013), so today's rows are the count. The row is written before the
// AI call and counted with it, so two checks at the same moment cannot both pass the limit (both are refused
// instead: safe for a cost guard). A row whose call got no answer at all is removed, so our errors do not use up
// the student's day. The profile ID always comes from the session (src/services/student.ts).
import "server-only";
import type { StoryAiResult } from "@/ai/essay-story";
import { AI_LIMITS } from "@/config/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { todayIso } from "./student";

export type ApplicationCheckClaim = { allowed: true; id: string } | { allowed: false; reason: "limit" | "unavailable" };

const startOfToday = () => `${todayIso()}T00:00:00Z`;

async function removeRow(id: string): Promise<void> {
  try {
    await createAdminClient().from("checks").delete().eq("id", id).eq("kind", "application");
  } catch {
    // The row stays and counts once more today: safe for a cost guard.
  }
}

/** Counts one AI application check for today, or refuses at the limit. Fails closed if it cannot count. */
export async function claimApplicationCheck(input: { profileId: string; universityId: string; inputKey: string; modelVersion: string }): Promise<ApplicationCheckClaim> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("checks")
    .insert({ profile_id: input.profileId, kind: "application", target_id: input.universityId, input_key: input.inputKey, model_version: input.modelVersion })
    .select("id")
    .single<{ id: string }>();
  if (error || !data) return { allowed: false, reason: "unavailable" };
  const { count, error: countError } = await admin
    .from("checks")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", input.profileId)
    .eq("kind", "application")
    .gte("created_at", startOfToday());
  if (countError || count == null) {
    await removeRow(data.id);
    return { allowed: false, reason: "unavailable" };
  }
  if (count > AI_LIMITS.applicationChecksPerDay) {
    await removeRow(data.id);
    return { allowed: false, reason: "limit" };
  }
  return { allowed: true, id: data.id };
}

/** Gives the check back when the AI returned nothing (an outage). */
export const releaseApplicationCheck = (id: string): Promise<void> => removeRow(id);

/**
 * Keeps the result with its row. An older result for this university is not shown again (its input changed), so its
 * AI words are removed; today's rows stay, because they are the count. Empty rows of earlier days go.
 */
export async function storeApplicationCheck(input: { id: string; profileId: string; universityId: string; result: StoryAiResult }): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("checks").update({ ai_result: input.result }).eq("id", input.id).eq("profile_id", input.profileId);
  if (error) {
    console.error("[studio] could not store the application check:", error.code ?? "unknown");
    return;
  }
  await Promise.all([
    admin.from("checks").update({ ai_result: null }).eq("profile_id", input.profileId).eq("kind", "application").eq("target_id", input.universityId).neq("id", input.id).not("ai_result", "is", null),
    admin.from("checks").delete().eq("profile_id", input.profileId).eq("kind", "application").is("ai_result", null).lt("created_at", startOfToday()),
  ]).catch(() => undefined);
}
