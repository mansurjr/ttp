// One-click stop for mail apps (RFC 8058): Gmail and others POST to the List-Unsubscribe link without opening a page.
// The long random token is the only key, so no sign-in is needed (spec 7.5). Running it twice is fine.
// Use in reminder emails:  List-Unsubscribe: <https://ttprep.si/unsubscribe/one-click?token=...>
//                          List-Unsubscribe-Post: List-Unsubscribe=One-Click
import { type NextRequest } from "next/server";
import { stopEmails } from "@/app/(app)/account/email-settings";
import { accountText } from "@/content/account";
import { parseUnsubscribeToken } from "@/logic/password-form";

const u = accountText.unsubscribe;
const fail = (error: string, status: number) => Response.json({ success: false, data: null, error }, { status });

export async function POST(request: NextRequest) {
  const token = parseUnsubscribeToken(request.nextUrl.searchParams.get("token"));
  if (!token) return fail(u.invalid, 400);
  const result = await stopEmails(token);
  if (result === "ok") return Response.json({ success: true, data: { stopped: true }, error: null });
  if (result === "invalid") return fail(u.invalid, 404);
  return fail(u.failed, 503);
}

/**
 * A person who opens this link in a browser gets the page with the button. Opening a link never stops emails.
 * A relative address: behind nginx, request.nextUrl.origin is the container's own address (http://0.0.0.0:3000).
 */
export function GET(request: NextRequest) {
  const token = parseUnsubscribeToken(request.nextUrl.searchParams.get("token"));
  const page = token ? `/unsubscribe?token=${encodeURIComponent(token)}` : "/unsubscribe";
  return new Response(null, { status: 303, headers: { Location: page, "Cache-Control": "no-store" } });
}
