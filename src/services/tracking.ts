// Records anonymous usage events for analytics (spec 1.7). Server only; visitor IDs are one-way HMAC hashes.
import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type UsageEvent =
  | "signed_up" | "onboarding_done" | "cost_xray_opened" | "advisor_question" | "feedback"
  | "university_viewed" | "explorer_searched" | "matches_opened" | "next_move_opened" | "path_chosen"
  | "futureproof_used" | "report_opened";

type Detail = Record<string, string | number | boolean | null>;

/** Deterministic one-way visitor hash (also used by admin analytics to group events per user). */
export function visitorHash(userId: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || (process.env.NODE_ENV === "production" ? "" : "local");
  if (!secret) return "";
  return createHmac("sha256", secret).update(userId).digest("hex").slice(0, 32);
}

/** Records one event. Never throws: tracking must not break a page. */
export async function track(event: UsageEvent, detail: Detail | null = null): Promise<void> {
  try {
    const db = await createClient();
    const { data } = await db.auth.getUser();
    const visitor = data.user ? visitorHash(data.user.id) || null : null;
    await createAdminClient().from("usage_events").insert({ event, visitor, detail });
  } catch {
    // Tracking is best effort.
  }
}

/** Records a page view after the response finishes; throttles anonymous bursts per IP to avoid DB bloat. */
export async function trackPageView(event: UsageEvent, detail: Detail | null = null): Promise<void> {
  let visitor: string | null = null;
  try {
    const { data } = await (await createClient()).auth.getUser();
    visitor = data.user ? visitorHash(data.user.id) || null : null;
  } catch {
    // Tracking is best effort.
  }
  if (!visitor) {
    const ip = await requestVisitorIp();
    if (!checkRateLimit("public-track", [{ key: `ip|${ip}`, limit: RATE_LIMITS.publicTrackIp }]).allowed) return;
  }
  after(async () => {
    try {
      await createAdminClient().from("usage_events").insert({ event, visitor, detail });
    } catch {
      // Tracking is best effort.
    }
  });
}
