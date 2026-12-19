// Records what people use, for the Insights dashboard (spec 1.7). Server only, no personal data:
// the visitor is an HMAC of the session user id with a server secret, so it cannot be turned back into the id.
import "server-only";
import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type UsageEvent =
  | "demo_started" | "signed_up" | "onboarding_done" | "cost_xray_opened" | "advisor_question" | "feedback"
  | "university_viewed" | "explorer_searched" | "matches_opened" | "next_move_opened" | "path_chosen"
  | "futureproof_used" | "report_opened";

type Detail = Record<string, string | number | boolean | null>;

function visitorHash(userId: string): string {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "local").update(userId).digest("hex").slice(0, 32);
}

/** Records one event. Never throws: tracking must not break a page. */
export async function track(event: UsageEvent, detail: Detail | null = null): Promise<void> {
  try {
    const db = await createClient();
    const { data } = await db.auth.getUser();
    await createAdminClient().from("usage_events").insert({ event, visitor: data.user ? visitorHash(data.user.id) : null, detail });
  } catch {
    // Tracking is best effort.
  }
}
