// The AI profile report (spec F8). Server only.
// Caches by profile hash so unchanged profiles never re-call the AI; writes reports via server role (migration 0012).
import "server-only";
import { createHash } from "node:crypto";
import { checkProfileReport, type ProfileReport } from "@/ai/checks";
import { REPORT } from "@/ai/config";
import { filledFields, missingInformation, stableJson, toAiProfile, type ProfileRows } from "@/ai/profile";
import { reportInput } from "@/ai/report-data";
import { SAVED_REPORT_EXAMPLE } from "@/ai/saved-example";
import { ProfileReportSchema } from "@/ai/schemas";
import { aiConfigured, writeProfileReport } from "@/ai/service";
import type { AiProfile } from "@/ai/tool-context";
import type { ReportState } from "@/components/profile/types";
import { profileText } from "@/content/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { addAiTokens, claimAiUse, loadProfileRows, releaseAiUse } from "./advisor-tools";
import { evaluateAll, getStudent, type Student } from "./student";
import { track } from "./tracking";

// After a failed build, skip automatic retries on page loads for a short cooldown window.
const recentFailures = new Map<string, number>();

/** Rechecks a saved or demo report against the current profile's filled/missing fields. */
function recheck(report: ProfileReport, profile: AiProfile): ProfileReport {
  return checkProfileReport(report, {
    filled: new Set(filledFields(profile)),
    missing: missingInformation(profile),
    fallbackSteps: profileText.fallbackSteps,
  }).report;
}

function fallback(student: Student, profile: AiProfile, reason: "busy" | "limit"): ReportState {
  if (student.isDemo) return { status: "ready", report: recheck(SAVED_REPORT_EXAMPLE, profile), origin: "example" };
  return { status: reason };
}

/** Loads the saved report for this session's student or builds a new one when the profile hash changes. */
export async function loadProfileReport(known?: { student: Student; rows: ProfileRows } | null, options: { manual?: boolean } = {}): Promise<ReportState> {
  const student = known?.student ?? (await getStudent());
  if (!student) return { status: "no_student" };
  void track("report_opened");
  const rows = known?.rows ?? (await loadProfileRows(student.profileId));
  if (!rows) return { status: "no_student" };

  const profile = toAiProfile(rows);
  // Hash PII-free profile fields + prompt version so unchanged plans reuse the saved report.
  const hash = createHash("sha256").update(stableJson({ prompt: REPORT.promptVersion, profile })).digest("hex");

  const db = await createClient();
  const { data: saved } = await db
    .from("ai_reports")
    .select("report")
    .eq("profile_id", student.profileId)
    .eq("profile_hash", hash)
    .eq("is_saved_example", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ report: unknown }>();
  const parsed = saved ? ProfileReportSchema.safeParse(saved.report) : null;
  if (parsed?.success) return { status: "ready", report: recheck(parsed.data, profile), origin: "saved" };

  if (!aiConfigured()) return fallback(student, profile, "busy");
  const failureKey = `${student.profileId}:${hash}`;
  const failedAt = recentFailures.get(failureKey);
  if (!options.manual && failedAt != null && Date.now() - failedAt < REPORT.retryAfterFailureMs) {
    return fallback(student, profile, "busy");
  }

  const claim = await claimAiUse(student.profileId);
  if (!claim.allowed) return fallback(student, profile, claim.reason === "limit" ? "limit" : "busy");

  // Compute deterministic match facts first so the AI only explains verified results.
  const { items } = await evaluateAll(student.input, student.timeZone);
  const { filled, englishMeetsAllPublished, data } = reportInput(profile, items);
  const result = await writeProfileReport({
    data,
    filled: new Set(filled),
    missing: data.missing_fields_labels,
    englishMeetsAllPublished,
    fallback: { summary: profileText.report.fallbackSummary, moneyNote: profileText.report.fallbackMoney, steps: profileText.fallbackSteps },
  });
  void addAiTokens(student.profileId, result.tokens);
  if (!result.ok) {
    const now = Date.now();
    for (const [k, at] of recentFailures) if (now - at >= REPORT.retryAfterFailureMs) recentFailures.delete(k);
    recentFailures.set(failureKey, now);
    if (result.tokens === 0) await releaseAiUse(student.profileId);
    return fallback(student, profile, "busy");
  }
  recentFailures.delete(failureKey);

  // Server-only write (matches ai_usage) so students cannot forge cached reports directly via PostgREST.
  const { error } = await createAdminClient()
    .from("ai_reports")
    .insert({ profile_id: student.profileId, profile_hash: hash, report: result.report });
  if (error) console.error("[report] could not save the report:", error.code ?? "unknown");
  return { status: "ready", report: result.report, origin: "new" };
}
