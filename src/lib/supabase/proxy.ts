// Refreshes the Supabase session on every request (used by src/proxy.ts) and prevents caching on private routes.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PRIVATE_PREFIXES = [
  "/account", "/admin", "/advisor", "/api/", "/auth/", "/dashboard",
  "/insights", "/matches", "/next-move", "/profile", "/reset-password", "/start", "/unsubscribe",
];

function markPrivateIfNeeded(request: NextRequest, response: NextResponse) {
  const path = request.nextUrl.pathname;
  if (PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || (prefix.endsWith("/") && path.startsWith(prefix)))) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return markPrivateIfNeeded(request, response);
  }
  // Visitors without a Supabase auth cookie have no session to refresh; skip the remote round-trip.
  if (!request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"))) {
    return markPrivateIfNeeded(request, response);
  }

  const isProd = process.env.NODE_ENV === "production";
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        // Lock session cookies HttpOnly + SameSite=Lax + Secure in production (no browser JS reads them).
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure: isProd,
            path: options?.path ?? "/",
          }),
        );
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Do not put code between createServerClient and getUser: it validates and refreshes the session.
  await supabase.auth.getUser();
  return markPrivateIfNeeded(request, response);
}
