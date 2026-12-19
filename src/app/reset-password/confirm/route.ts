// Reset link that works on any device (spec F2, P1). The /auth/callback link needs the one-time code check that was
// stored in the browser that asked for the email, so it fails when the email is opened on a phone. This link carries
// a one-time token instead. The recovery email template links here (src/emails/auth.ts, RECOVERY_URL):
//   {{ .SiteURL }}/reset-password/confirm?token_hash={{ .TokenHash }}&type=recovery
import { type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// GoTrue does not URL-encode the token in its template, so only its own characters are let through.
const Params = z.object({ token_hash: z.string().min(8).max(512).regex(/^[A-Za-z0-9_-]+$/), type: z.literal("recovery") });

export async function GET(request: NextRequest) {
  const parsed = Params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (parsed.success) {
    const db = await createClient();
    const { error } = await db.auth.verifyOtp({ token_hash: parsed.data.token_hash, type: "recovery" });
    if (error) console.error("[reset-password] link not accepted:", error.code ?? error.status ?? "unknown");
  }
  // With a fresh link session the page shows the form; without one it says the link does not work.
  // A relative address: it stays on the site the student opened, whatever Host or X-Forwarded-Host says.
  return new Response(null, { status: 303, headers: { Location: "/reset-password", "Cache-Control": "no-store" } });
}
