// Cross-device password reset link (spec F2, P1): exchanges recovery token_hash for a short recovery session.
import { type NextRequest } from "next/server";
import { z } from "zod";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

// GoTrue does not URL-encode the token in its template, so only token-safe characters are accepted.
const Params = z.object({ token_hash: z.string().min(8).max(512).regex(/^[A-Za-z0-9_-]+$/), type: z.literal("recovery") });

export async function GET(request: NextRequest) {
  const ip = await requestVisitorIp(request);
  const gate = checkRateLimit("reset-confirm", [{ key: `ip|${ip}`, limit: RATE_LIMITS.tokenIp }]);
  if (!gate.allowed) {
    return new Response("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(gate.retryAfterSeconds), "Cache-Control": "no-store" },
    });
  }

  const parsed = Params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (parsed.success) {
    const db = await createClient();
    const { error } = await db.auth.verifyOtp({ token_hash: parsed.data.token_hash, type: "recovery" });
    if (error) console.error("[reset-password] link not accepted:", error.code ?? error.status ?? "unknown");
  }
  return new Response(null, { status: 303, headers: { Location: "/reset-password", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
