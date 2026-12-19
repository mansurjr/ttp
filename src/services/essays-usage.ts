// The daily limit of essay checks (spec 2.6, 6.6: 10 a day for each student, AI_LIMITS.essayChecksPerDay). Server only.
// The same mechanism as the advisor's limit (advisor-tools.ts): ai_usage is server-only (migration 0005), so the admin
// client writes it, keyed by the profile ID from the session. Each change is a compare-and-set, so parallel checks
// cannot lose a count or pass the limit. The column is essay_checks (migration 0013).
import "server-only";
import { AI_LIMITS } from "@/config/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { todayIso } from "./student";

const CHANGE_ATTEMPTS = 8;
const CHANGE_WAIT_MS = 40;

async function changeEssayChecks(profileId: string, change: (current: number) => number | null): Promise<number | "refused" | "unavailable"> {
  const admin = createAdminClient();
  const date = todayIso();
  for (let attempt = 0; attempt < CHANGE_ATTEMPTS; attempt++) {
    // A fresh signal opts this read out of request memoization, so every attempt reads the number as it is now.
    const read = await admin.from("ai_usage").select("essay_checks").eq("profile_id", profileId).eq("date", date).abortSignal(new AbortController().signal).maybeSingle<{ essay_checks: number }>();
    if (read.error) return "unavailable";
    if (!read.data) {
      const created = await admin.from("ai_usage").upsert({ profile_id: profileId, date }, { onConflict: "profile_id,date", ignoreDuplicates: true });
      if (created.error) return "unavailable";
      continue;
    }
    const current = read.data.essay_checks;
    const next = change(current);
    if (next == null) return "refused";
    const saved = await admin.from("ai_usage").update({ essay_checks: next }).eq("profile_id", profileId).eq("date", date).eq("essay_checks", current).select("essay_checks");
    if (saved.error) return "unavailable";
    if (saved.data?.length === 1) return next;
    await new Promise((resolve) => setTimeout(resolve, Math.random() * CHANGE_WAIT_MS * (attempt + 1)));
  }
  return "unavailable";
}

export type EssayCheckClaim = { allowed: true; used: number } | { allowed: false; reason: "limit" | "unavailable" };

/** Counts one essay check for today, or refuses at the limit. Fails closed if the count cannot be changed. */
export async function claimEssayCheck(profileId: string): Promise<EssayCheckClaim> {
  const result = await changeEssayChecks(profileId, (used) => (used >= AI_LIMITS.essayChecksPerDay ? null : used + 1));
  if (result === "refused") return { allowed: false, reason: "limit" };
  if (result === "unavailable") return { allowed: false, reason: "unavailable" };
  return { allowed: true, used: result };
}

/** Gives a check back when the AI returned nothing (an outage), so our errors do not use up the student's day. */
export async function releaseEssayCheck(profileId: string): Promise<void> {
  try {
    await changeEssayChecks(profileId, (used) => (used > 0 ? used - 1 : null));
  } catch {
    // The count stays one higher: safe for a cost guard.
  }
}
