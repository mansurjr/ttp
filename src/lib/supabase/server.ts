// Supabase client for Server Components, Server Functions and Route Handlers.
// 100% server-side auth (no createBrowserClient), so cookies are locked HttpOnly + SameSite=Lax + Secure in prod.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: isProd,
              path: options?.path ?? "/",
            }),
          );
        } catch {
          // Called from a Server Component where cookies are read-only; src/proxy.ts handles refresh writes.
        }
      },
    },
  });
}
