"use server";
// "Apply" on an advisor action card. The browser copy is only a request: shape-checked here, re-validated in the service.
import { revalidatePath } from "next/cache";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { parseAdvisorAction } from "@/logic/advisor-action-schema";
import { applyAdvisorAction, type ApplyActionReason } from "@/services/advisor-actions";
import { getStudent, todayIso } from "@/services/student";

export type ApplyFromChatResult = { ok: true } | { ok: false; reason: ApplyActionReason | "invalid" | "no_student" | "busy" };

const PATHS = ["/dashboard", "/roadmap", "/matches", "/profile", "/next-move", "/studio"];

export async function applyAdvisorActionFromChat(input: unknown): Promise<ApplyFromChatResult> {
  const action = parseAdvisorAction(input);
  if (!action) return { ok: false, reason: "invalid" };
  try {
    const student = await getStudent();
    if (!student) return { ok: false, reason: "no_student" };
    if (!checkRateLimit("advisor-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
      return { ok: false, reason: "busy" };
    }
    const result = await applyAdvisorAction(student, action, todayIso(student.timeZone));
    if (result.ok) for (const path of PATHS) revalidatePath(path);
    return result;
  } catch (error) {
    console.error("[advisor] apply action failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { ok: false, reason: "failed" };
  }
}
