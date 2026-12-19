// Shared sliding-window in-memory rate limiter for auth, API routes, and Server Actions (single-node server).
import "server-only";
import { headers } from "next/headers";
import { AUTH_RATE_LIMIT } from "@/config/auth";
import { takeAttempts, visitorAddress } from "@/logic/auth-form";

export interface RateBucket {
  key: string;
  limit: { attempts: number; windowMs: number };
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

const stores = new Map<string, Map<string, number[]>>();

export const RATE_LIMITS = {
  advisorUser: { attempts: 10, windowMs: 60_000 },
  advisorIp: { attempts: 30, windowMs: 60_000 },
  tokenIp: { attempts: 20, windowMs: 10 * 60_000 },
  cronFailIp: { attempts: 10, windowMs: 10 * 60_000 },
  actionUser: { attempts: 20, windowMs: 60_000 },
  publicTrackIp: { attempts: 30, windowMs: 10 * 60_000 },
} as const;

/** Reads the nginx-appended client IP (last X-Forwarded-For entry) from a Request or Next.js headers(). */
export async function requestVisitorIp(request?: Request): Promise<string> {
  const forwarded = request ? request.headers.get("x-forwarded-for") : (await headers()).get("x-forwarded-for");
  return visitorAddress(forwarded);
}

/**
 * Checks and records one attempt across all supplied buckets atomically.
 * Each namespace keeps its own bounded map so flooding one endpoint cannot evict limits on another.
 */
export function checkRateLimit(namespace: string, buckets: readonly RateBucket[], now: number = Date.now()): RateLimitResult {
  let map = stores.get(namespace);
  if (!map) {
    map = new Map();
    stores.set(namespace, map);
  }

  // Prune expired buckets first, then oldest entries if this namespace grows past the cap.
  if (map.size > AUTH_RATE_LIMIT.maxKeys) {
    const maxWindow = Math.max(...buckets.map((b) => b.limit.windowMs), AUTH_RATE_LIMIT.windowMs);
    for (const [key, times] of map) if (!times.some((time) => now - time < maxWindow)) map.delete(key);
    for (const key of map.keys()) {
      if (map.size <= AUTH_RATE_LIMIT.maxKeys) break;
      map.delete(key);
    }
  }

  const result = takeAttempts(buckets.map((b) => ({ times: map.get(b.key) ?? [], limit: b.limit })), now);
  buckets.forEach((b, i) => {
    // Delete then re-insert to preserve LRU order for pruning.
    map.delete(b.key);
    map.set(b.key, result.times[i] ?? []);
  });

  if (result.allowed) return { allowed: true, retryAfterSeconds: 0 };

  // Compute shortest wait until a blocked bucket opens a slot.
  let retryMs = 1_000;
  buckets.forEach((b, i) => {
    const times = result.times[i] ?? [];
    if (times.length >= b.limit.attempts && times[0] != null) {
      retryMs = Math.max(retryMs, b.limit.windowMs - (now - times[0]));
    }
  });
  return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1_000)) };
}
