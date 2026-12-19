// Confirm-email links that work on any device (spec F2). GoTrue's own link needs the one-time code check stored in
// the browser that signed up, so it fails when the email is opened on a phone. This link carries a one-time token.
// The confirmation and email change templates link here (src/emails/auth.ts, confirmUrl). A confirmed sign-up
// also queues the welcome email (src/services/welcome.ts decides if it goes out).
import { type NextRequest } from "next/server";
import { z } from "zod";
import { siteOrigin } from "@/app/(app)/account/guards";
import { AFTER_SIGN_IN } from "@/config/auth";
import { createClient } from "@/lib/supabase/server";
import { welcomeAfterResponse } from "@/services/welcome";

// GoTrue does not URL-encode the token in its template, so only its own characters are let through.
const Params = z.object({ token_hash: z.string().min(8).max(512).regex(/^[A-Za-z0-9_-]+$/), type: z.enum(["signup", "email_change"]) });

export async function GET(request: NextRequest) {
  const parsed = Params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  let ok = false;
  if (parsed.success) {
    const db = await createClient();
    const { data, error } = await db.auth.verifyOtp({ token_hash: parsed.data.token_hash, type: parsed.data.type });
    ok = !error;
    if (ok) welcomeAfterResponse(data.user?.id, await siteOrigin());
  }
  // Relative addresses: the student stays on the site they opened, whatever Host or X-Forwarded-Host says.
  const location = ok ? AFTER_SIGN_IN : "/signin?error=confirm";
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}
