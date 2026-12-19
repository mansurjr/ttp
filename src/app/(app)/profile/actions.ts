"use server";
// "Refresh" on the AI profile report (spec F8, 6.6): rebuilds only if the profile changed since the saved report.
import type { ReportState } from "@/components/profile/types";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { loadProfileReport } from "@/services/report";
import { getStudent } from "@/services/student";

export async function refreshReport(): Promise<ReportState> {
  try {
    const student = await getStudent();
    if (!student) return { status: "no_student" };
    if (!checkRateLimit("report-refresh", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
      return { status: "busy" };
    }
    return await loadProfileReport(null, { manual: true });
  } catch (error) {
    console.error("[report] refresh failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { status: "busy" };
  }
}
