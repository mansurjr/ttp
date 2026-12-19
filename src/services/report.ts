// The AI profile report (spec F8). Server only.
// Spec 6.6 "Save results": the report is saved with a hash of the profile fields that matter. If the profile has not
// changed, the saved report is shown and the AI is not called again. The student comes from the session (spec 6.3).
import "server-only";
import { createHash } from "node:crypto";
import { checkProfileReport, type ProfileReport } from "@/ai/checks";
import { REPORT } from "@/ai/config";
import { filledFields, missingInformation, stableJson, toAiProfile, type ProfileRows } from "@/ai/profile";
import { SAVED_REPORT_EXAMPLE } from "@/ai/saved-example";
import { PROFILE_FIELDS, ProfileReportSchema } from "@/ai/schemas";
import { aiConfigured, writeProfileReport } from "@/ai/service";
import type { AiProfile } from "@/ai/tool-context";
import { GROUP_MEANING } from "@/ai/tool-runs";
import type { ReportState } from "@/components/profile/types";
import { profileText } from "@/content/profile";
import { createClient } from "@/lib/supabase/server";
import { fundingGroup } from "@/logic/opportunities";
import { addAiTokens, claimAiUse, loadProfileRows, releaseAiUse } from "./advisor-tools";
import { evaluateAll, getStudent, type Student } from "./student";
import { track } from "./tracking";

/** sha256 of the profile as the AI sees it (no name, email or school) and the prompt version. */
export function profileHash(profile: AiProfile): string {
  return createHash("sha256").update(stableJson({ prompt: REPORT.promptVersion, profile })).digest("hex");
}

/** What the AI gets: the profile, which fields are filled or empty, and results already computed by src/logic. */
async function reportData(student: Student, profile: AiProfile) {
  const filled = filledFields(profile);
  const { items } = await evaluateAll(student.input);
  const counts = { match: 0, not_yet: 0, not_fit: 0, not_chosen: 0 };
  for (const { card } of items) counts[card.list] += 1;
  return {
    filled,
    data: {
      profile,
      filled_fields: filled,
      missing_fields: PROFILE_FIELDS.filter((f) => !filled.includes(f)),
      missing_fields_labels: missingInformation(profile),
      // Words and scores only: the report must not write money amounts (spec 6.4 rule 3).
      results: {
        universities_by_list: counts,
        matches: items.filter((i) => i.card.list === "match").map(({ record, card }) => ({
          name: record.university.name,
          level: card.level.level,
          match_score_fit_not_chance: card.match.shown,
          money_score: card.money.score,
          funding: GROUP_MEANING[fundingGroup(card)],
        })),
      },
    },
  };
}

/** Code knows which fields are filled, so a saved or example report is checked again for today's profile. */
function recheck(report: ProfileReport, profile: AiProfile): ProfileReport {
  return checkProfileReport(report, {
    filled: new Set(filledFields(profile)),
    missing: missingInformation(profile),
    fallbackSteps: profileText.fallbackSteps,
  }).report;
}

function fallback(student: Student, profile: AiProfile, reason: "busy" | "limit"): ReportState {
  // Spec 6.7: the demo student may see the saved example, always labelled "Saved example".
  if (student.isDemo) return { status: "ready", report: recheck(SAVED_REPORT_EXAMPLE, profile), origin: "example" };
  return { status: reason };
}

// Spec 6.6 "Limit requests on the AI": after a failed build, page views do not call the AI again for a few minutes.
// Kept in this server process only; a restart simply allows one more try.
const recentFailures = new Map<string, number>();

function failedRecently(key: string): boolean {
  const at = recentFailures.get(key);
  return at != null && Date.now() - at < REPORT.retryAfterFailureMs;
}

function rememberFailure(key: string): void {
  const now = Date.now();
  for (const [k, at] of recentFailures) if (now - at >= REPORT.retryAfterFailureMs) recentFailures.delete(k);
  recentFailures.set(key, now);
}

/**
 * The report for the student in this session. Returns the saved report when the profile has not changed
 * (no AI call); otherwise builds a new one with the fast model and saves it.
 * The page passes the student and rows it already read. `manual` = the student pressed Refresh or Try again.
 */
export async function loadProfileReport(known?: { student: Student; rows: ProfileRows } | null, options: { manual?: boolean } = {}): Promise<ReportState> {
  const student = known?.student ?? (await getStudent());
  if (!student) return { status: "no_student" };
  void track("report_opened");
  const rows = known?.rows ?? (await loadProfileRows(student.profileId));
  if (!rows) return { status: "no_student" };
  const profile = toAiProfile(rows);
  const hash = profileHash(profile);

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
  if (!options.manual && failedRecently(failureKey)) return fallback(student, profile, "busy");
  const claim = await claimAiUse(student.profileId);
  if (!claim.allowed) return fallback(student, profile, claim.reason === "limit" ? "limit" : "busy");

  const { filled, data } = await reportData(student, profile);
  const result = await writeProfileReport({
    data,
    filled: new Set(filled),
    missing: data.missing_fields_labels,
    fallback: { summary: profileText.report.fallbackSummary, moneyNote: profileText.report.fallbackMoney, steps: profileText.fallbackSteps },
  });
  void addAiTokens(student.profileId, result.tokens);
  if (!result.ok) {
    rememberFailure(failureKey);
    // No answer came back at all (for example the provider is down): this try does not count (spec 6.6).
    if (result.tokens === 0) await releaseAiUse(student.profileId);
    return fallback(student, profile, "busy");
  }
  recentFailures.delete(failureKey);

  const { error } = await db.from("ai_reports").insert({ profile_id: student.profileId, profile_hash: hash, report: result.report });
  if (error) console.error("[report] could not save the report:", error.code ?? "unknown");
  return { status: "ready", report: result.report, origin: "new" };
}
