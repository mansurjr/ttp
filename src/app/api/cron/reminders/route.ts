// POST /api/cron/reminders: the daily reminder run (spec 10.2). Called by the cron service in
// deploy/docker-compose.app.yml at 08:00 Tashkent time, with "Authorization: Bearer <CRON_SECRET>".
// The answer holds only counts, never an address or a name. GET and other methods get 405 from Next.js.
import { CRON_SECRET_MIN_LENGTH } from "@/config/email";
import { emailText } from "@/content/email";
import { siteUrlFrom } from "@/lib/email/config";
import { fail, ok } from "@/lib/email/respond";
import { bearerToken, safeEqual } from "@/lib/email/secret";
import { runReminders, type RunCounts } from "@/services/reminders";

const e = emailText.api;

// One run at a time on this server. The email log keys stop duplicates anyway; this stops double work.
let running = false;

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < CRON_SECRET_MIN_LENGTH || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return fail(e.notSetUp, 503);
  }
  if (!safeEqual(bearerToken(request.headers.get("authorization")) ?? "", secret)) return fail(e.unauthorized, 401);
  if (running) return fail(e.busy, 409);

  // In production the links must use SITE_URL: the cron service calls the app on its internal address.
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
