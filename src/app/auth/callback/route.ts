// Google sends the student back here with a one-time code (spec F2). We swap it for a session, then go on.
// The first Google sign-in also queues the welcome email (src/services/welcome.ts decides if it goes out).
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { siteOrigin } from "@/app/(app)/account/guards";
import { AFTER_SIGN_IN } from "@/config/auth";
import { createClient } from "@/lib/supabase/server";
import { originFromHeaders, safeNextPath } from "@/logic/auth-form";
import { welcomeAfterResponse } from "@/services/welcome";

const code = z.string().min(1).max(512);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const origin =
    originFromHeaders({
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
      forwardedProto: request.headers.get("x-forwarded-proto"),
    }) ?? request.nextUrl.origin;

  const parsed = code.safeParse(params.get("code"));
  if (parsed.success) {
    const db = await createClient();
    const { data, error } = await db.auth.exchangeCodeForSession(parsed.data);
    // safeNextPath keeps only same-site paths; the origin check is a second lock on the door.
    const target = new URL(next, origin);
    if (!error) {
      welcomeAfterResponse(data.user?.id, await siteOrigin());
      return NextResponse.redirect(target.origin === new URL(origin).origin ? target : new URL(AFTER_SIGN_IN, origin));
    }
  }
  // A reset link that failed: the reset page explains it and offers a new link.
  if (next.startsWith("/reset-password")) return NextResponse.redirect(new URL("/reset-password", origin));
  // Google said no, the code expired, or the link was opened twice. The sign-in page explains it in plain words.
  const back = new URL("/signin", origin);
  back.searchParams.set("error", "oauth");
  if (next !== AFTER_SIGN_IN) back.searchParams.set("next", next);
  return NextResponse.redirect(back);
}
