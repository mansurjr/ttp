// Cross-device confirm-email route (spec F2): verifies the one-time token_hash and queues the welcome email.
import { type NextRequest } from "next/server";
import { z } from "zod";
import { siteOrigin } from "@/app/(app)/account/guards";
import { AFTER_SIGN_IN } from "@/config/auth";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { welcomeAfterResponse } from "@/services/welcome";

// GoTrue does not URL-encode the token in its template, so only token-safe characters are accepted.
const Params = z.object({ token_hash: z.string().min(8).max(512).regex(/^[A-Za-z0-9_-]+$/), type: z.enum(["signup", "email_change"]) });

export async function GET(request: NextRequest) {
  const ip = await requestVisitorIp(request);
  const gate = checkRateLimit("auth-confirm", [{ key: `ip|${ip}`, limit: RATE_LIMITS.tokenIp }]);
  if (!gate.allowed) {
    return new Response("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(gate.retryAfterSeconds), "Cache-Control": "no-store" },
    });
  }

  const parsed = Params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  let location = "/signin?error=confirm";
  if (parsed.success) {
    const db = await createClient();
    const { data, error } = await db.auth.verifyOtp({ token_hash: parsed.data.token_hash, type: parsed.data.type });
    if (!error) {
      welcomeAfterResponse(data.user?.id, await siteOrigin());
      // Send newly confirmed users with no plan straight to /start; existing plans go to /dashboard.
      location = AFTER_SIGN_IN;
      if (parsed.data.type === "signup" && data.user) {
        const { data: profile } = await db.from("profiles").select("id").eq("user_id", data.user.id).maybeSingle();
        if (!profile) location = "/start";
      }
    }
  }
  // Relative Location keeps the user on the current site regardless of Host/X-Forwarded-Host headers.
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
