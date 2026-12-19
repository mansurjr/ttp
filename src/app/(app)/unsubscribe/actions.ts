"use server";
// "Stop reminder emails" from the link in every reminder email (spec 7.5). The long random token is the only key,
// so no sign-in is needed: the student may open the email on a phone where they are not signed in.
import { stopEmails } from "@/app/(app)/account/email-settings";
import { parseUnsubscribeToken } from "@/logic/password-form";

export type StopState = { status: "idle" } | { status: "done" } | { status: "invalid" } | { status: "failed" };

export async function stopReminderEmails(_prev: StopState, formData: FormData): Promise<StopState> {
  const token = parseUnsubscribeToken(formData.get("token"));
  if (!token) return { status: "invalid" };
  const result = await stopEmails(token);
  if (result === "ok") return { status: "done" };
  if (result === "invalid") return { status: "invalid" };
  return { status: "failed" };
}
