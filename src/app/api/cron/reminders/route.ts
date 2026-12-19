// POST /api/cron/reminders: daily reminder run called with "Authorization: Bearer <CRON_SECRET>".
// Returns counts only; unauthorized bursts are rate-limited per IP.
import { CRON_SECRET_MIN_LENGTH } from "@/config/email";
import { emailText } from "@/content/email";
import { siteUrlFrom } from "@/lib/email/config";
import { fail, ok } from "@/lib/email/respond";
import { bearerToken, safeEqual } from "@/lib/email/secret";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { runReminders, type RunCounts } from "@/services/reminders";

const e = emailText.api;
let running = false;

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < CRON_SECRET_MIN_LENGTH || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return fail(e.notSetUp, 503);
  }
  if (!safeEqual(bearerToken(request.headers.get("authorization")) ?? "", secret)) {
    // Rate-limit failed auth attempts by IP to prevent secret probing.
    const ip = await requestVisitorIp(request);
    const gate = checkRateLimit("cron-fail", [{ key: `ip|${ip}`, limit: RATE_LIMITS.cronFailIp }]);
    if (!gate.allowed) {
      return Response.json(
        { success: false, data: null, error: e.unauthorized },
        { status: 429, headers: { "Retry-After": String(gate.retryAfterSeconds), "Cache-Control": "no-store" } },
      );
    }
    return fail(e.unauthorized, 401);
  }
  if (running) return fail(e.busy, 409);

  // In production, links must use SITE_URL because the cron container calls the app on its internal hostname.
  const siteUrl = siteUrlFrom(process.env, process.env.NODE_ENV === "production" ? null : new URL(request.url).origin);
  if (!siteUrl) return fail(e.notSetUp, 503);

  running = true;
  try {
    const counts: RunCounts = await runReminders({ now: new Date(), siteUrl });
    return ok(counts);
  } catch (error) {
    console.error(`[reminders] run failed: ${error instanceof Error ? error.message.slice(0, 160) : "unknown"}`);
    return fail(e.failed, 500);
  } finally {
    running = false;
  }
}
