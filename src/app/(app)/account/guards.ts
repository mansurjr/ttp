// Shared server checks for the account and password pages: unified rate limit and trusted site origin.
import "server-only";
import { headers } from "next/headers";
import { FORGOT_RATE_LIMITS } from "@/config/account";
import { AUTH_RATE_LIMIT } from "@/config/auth";
import { siteUrlFrom } from "@/lib/email/config";
import { checkRateLimit, requestVisitorIp } from "@/lib/rate-limit";
import { originFromHeaders } from "@/logic/auth-form";

type Kind = "forgot" | "reset" | "change" | "delete";

/** Counts one try per visitor/email (forgot) or per signed-in user ID (reset, change, delete). */
export async function allowTry(kind: Kind, key: { email: string } | { userId: string }): Promise<boolean> {
  if ("email" in key) {
    const visitor = await requestVisitorIp();
    const [perVisitorAndEmail, perEmail, perVisitor] = FORGOT_RATE_LIMITS;
    return checkRateLimit(kind, [
      { key: `ve|${visitor}|${key.email}`, limit: perVisitorAndEmail },
      { key: `e|${key.email}`, limit: perEmail },
      { key: `v|${visitor}`, limit: perVisitor },
    ]).allowed;
  }
  return checkRateLimit(kind, [{ key: `u|${key.userId}`, limit: AUTH_RATE_LIMIT }]).allowed;
}

/**
 * Trusted site origin for email and OAuth links. In production SITE_URL is required so spoofed Host headers
 * cannot redirect users elsewhere; locally it falls back to request headers.
 */
export async function siteOrigin(): Promise<string | null> {
  if (process.env.NODE_ENV === "production") return siteUrlFrom(process.env, null);
  const h = await headers();
  const fromHeaders = originFromHeaders({ host: h.get("host"), forwardedHost: h.get("x-forwarded-host"), forwardedProto: h.get("x-forwarded-proto") });
  return siteUrlFrom(process.env, fromHeaders);
}
