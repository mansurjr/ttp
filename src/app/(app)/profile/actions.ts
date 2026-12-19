"use server";
// "Refresh" on the AI profile report (spec F8, 6.6): rebuilds only if the profile changed since the saved report.
import type { ReportState } from "@/components/profile/types";
import { loadProfileReport } from "@/services/report";

export async function refreshReport(): Promise<ReportState> {
  try {
    return await loadProfileReport(null, { manual: true });
  } catch (error) {
    console.error("[report] refresh failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { status: "busy" };
  }
}
