// Shared server checks for the account and password pages: the try limit and the site's own address.
import "server-only";
import { headers } from "next/headers";
import { AUTH_RATE_LIMIT } from "@/config/auth";
import { FORGOT_RATE_LIMITS } from "@/config/account";
import { siteUrlFrom } from "@/lib/email/config";
import { originFromHeaders, takeAttempts, visitorAddress } from "@/logic/auth-form";

type Kind = "forgot" | "reset" | "change" | "delete";

// Tries per visitor (spec 7.5). Kept in memory: the app runs as one server (deploy/docker-compose.app.yml).
// One map per kind, so filling one (for example with many made-up emails) never touches the others.
const tries: Record<Kind, Map<string, number[]>> = { forgot: new Map(), reset: new Map(), change: new Map(), delete: new Map() };

/** Drops old lists when a map grows too big: first the finished ones, then the least recently used. Never all. */
function prune(map: Map<string, number[]>, now: number) {
  if (map.size <= AUTH_RATE_LIMIT.maxKeys) return;
  for (const [key, times] of map) if (!times.some((time) => now - time < AUTH_RATE_LIMIT.windowMs)) map.delete(key);
  for (const key of map.keys()) {
    if (map.size <= AUTH_RATE_LIMIT.maxKeys) break;
    map.delete(key);
  }
}

/**
 * One more try for this action. An email is counted per visitor and email, per email and per visitor (the same
 * three locks as sign-in); a signed-in student is counted by their ID alone, so changing address does not give more
 * guesses at the current password.
 */
export async function allowTry(kind: Kind, key: { email: string } | { userId: string }): Promise<boolean> {
  let buckets: { key: string; limit: { attempts: number; windowMs: number } }[];
  if ("email" in key) {
    // Only the address nginx adds. A visitor can send any X-Real-IP or earlier X-Forwarded-For entry.
    const visitor = visitorAddress((await headers()).get("x-forwarded-for"));
    const [perVisitorAndEmail, perEmail, perVisitor] = FORGOT_RATE_LIMITS;
    buckets = [
      { key: `ve|${visitor}|${key.email}`, limit: perVisitorAndEmail },
      { key: `e|${key.email}`, limit: perEmail },
      { key: `v|${visitor}`, limit: perVisitor },
    ];
  } else {
    buckets = [{ key: `u|${key.userId}`, limit: AUTH_RATE_LIMIT }];
  }
  const map = tries[kind];
  const now = Date.now();
  prune(map, now);
  const result = takeAttempts(buckets.map((b) => ({ times: map.get(b.key) ?? [], limit: b.limit })), now);
  buckets.forEach((b, i) => {
    // Delete, then set, so the map stays in order of last use for prune().
    map.delete(b.key);
    map.set(b.key, result.times[i] ?? []);
  });
  return result.allowed;
}

/**
 * The site's own address for links in emails, never from a form. SITE_URL wins when it is set. In production it
 * must be set: nginx passes a visitor's own X-Forwarded-Host through, so a made-up header could otherwise point a
 * reset link at another site. Without it, local runs use the request headers. null = the page shows a plain error.
 */
export async function siteOrigin(): Promise<string | null> {
  if (process.env.NODE_ENV === "production") return siteUrlFrom(process.env, null);
  const h = await headers();
  const fromHeaders = originFromHeaders({ host: h.get("host"), forwardedHost: h.get("x-forwarded-host"), forwardedProto: h.get("x-forwarded-proto") });
  return siteUrlFrom(process.env, fromHeaders);
}
