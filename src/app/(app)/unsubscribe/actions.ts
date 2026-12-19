"use server";
// "Stop reminder emails" from the link in every reminder email (spec 7.5). Token-based, rate-limited per IP.
import { stopEmails } from "@/app/(app)/account/email-settings";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { parseUnsubscribeToken } from "@/logic/password-form";

export type StopState = { status: "idle" } | { status: "done" } | { status: "invalid" } | { status: "failed" };

export async function stopReminderEmails(_prev: StopState, formData: FormData): Promise<StopState> {
  const ip = await requestVisitorIp();
  if (!checkRateLimit("unsubscribe", [{ key: `ip|${ip}`, limit: RATE_LIMITS.tokenIp }]).allowed) {
    return { status: "failed" };
  }
  const token = parseUnsubscribeToken(formData.get("token"));
  if (!token) return { status: "invalid" };
  const result = await stopEmails(token);
  if (result === "ok") return { status: "done" };
  if (result === "invalid") return { status: "invalid" };
  return { status: "failed" };
}
