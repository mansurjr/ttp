// Google OAuth callback (spec F2): exchanges the one-time code for a session and queues the welcome email.
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { siteOrigin } from "@/app/(app)/account/guards";
import { AFTER_SIGN_IN } from "@/config/auth";
import { checkRateLimit, RATE_LIMITS, requestVisitorIp } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { googleJoinedUnprovenAccount, safeNextPath } from "@/logic/auth-form";
import { welcomeAfterResponse } from "@/services/welcome";

const Code = z.string().min(1).max(512);

export async function GET(request: NextRequest) {
  const ip = await requestVisitorIp(request);
  const gate = checkRateLimit("auth-callback", [{ key: `ip|${ip}`, limit: RATE_LIMITS.tokenIp }]);
  if (!gate.allowed) {
    return new Response("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(gate.retryAfterSeconds), "Cache-Control": "no-store" },
    });
  }

  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const origin = (await siteOrigin()) ?? request.nextUrl.origin;

  const parsed = Code.safeParse(params.get("code"));
  if (parsed.success) {
    const db = await createClient();
    const { data, error } = await db.auth.exchangeCodeForSession(parsed.data);
    // A Google sign-in that was joined to an older password account whose email nobody proved: someone else may
    // hold that password, so do not let the Google user in (googleJoinedUnprovenAccount explains the case).
    const isGoogle = data.user?.identities?.some((i) => i.provider === "google") ?? false;
    if (!error && isGoogle && googleJoinedUnprovenAccount(data.user)) {
      await db.auth.signOut();
      const taken = new URL("/signin", origin);
      taken.searchParams.set("error", "google_taken");
      const res = NextResponse.redirect(taken);
      res.headers.set("Referrer-Policy", "no-referrer");
      res.headers.set("Cache-Control", "no-store");
      return res;
    }
    if (!error) {
      welcomeAfterResponse(data.user?.id, origin);
      // First-time Google sign-in without a profile lands on /start when no explicit next was requested.
      let destination = next;
      if (next === AFTER_SIGN_IN && data.user) {
        const { data: profile } = await db.from("profiles").select("id").eq("user_id", data.user.id).maybeSingle();
        if (!profile) destination = "/start";
      }
      revalidatePath("/", "layout");
      const res = NextResponse.redirect(new URL(destination, origin));
      res.headers.set("Referrer-Policy", "no-referrer");
      res.headers.set("Cache-Control", "no-store");
      return res;
    }
  }

  // Failed password reset link goes back to /reset-password; failed Google sign-in shows a plain error on /signin.
  if (next.startsWith("/reset-password")) return NextResponse.redirect(new URL("/reset-password", origin));
  const back = new URL("/signin", origin);
  back.searchParams.set("error", "oauth");
  if (next !== AFTER_SIGN_IN) back.searchParams.set("next", next);
  const res = NextResponse.redirect(back);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
