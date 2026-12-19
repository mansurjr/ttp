// One-click unsubscribe for mail apps (RFC 8058). Token-based (no sign-in), rate-limited per IP.
import { type NextRequest } from "next/server";
import { stopEmails } from "@/app/(app)/account/email-settings";
import { accountText } from "@/content/account";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { parseUnsubscribeToken } from "@/logic/password-form";

const u = accountText.unsubscribe;
const fail = (error: string, status: number, extra?: Record<string, string>) =>
  Response.json({ success: false, data: null, error }, { status, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", ...extra } });

export async function POST(request: NextRequest) {
  const ip = await requestVisitorIp(request);
  const gate = checkRateLimit("unsubscribe", [{ key: `ip|${ip}`, limit: RATE_LIMITS.tokenIp }]);
  if (!gate.allowed) return fail(u.failed, 429, { "Retry-After": String(gate.retryAfterSeconds) });

  const token = parseUnsubscribeToken(request.nextUrl.searchParams.get("token"));
  if (!token) return fail(u.invalid, 400);
  const result = await stopEmails(token);
  if (result === "ok") {
    return Response.json(
      { success: true, data: { stopped: true }, error: null },
      { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
    );
  }
  if (result === "invalid") return fail(u.invalid, 404);
  return fail(u.failed, 503);
}

/** Browser clicks redirect to /unsubscribe?token=... so opening a link never mutates state. */
export function GET(request: NextRequest) {
  const token = parseUnsubscribeToken(request.nextUrl.searchParams.get("token"));
  const page = token ? `/unsubscribe?token=${encodeURIComponent(token)}` : "/unsubscribe";
  return new Response(null, { status: 303, headers: { Location: page, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
