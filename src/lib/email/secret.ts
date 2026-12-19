// Constant-time comparison for the cron secret. Both sides are hashed first, so the compare takes the same time
// for any input length and never tells an attacker how much of the secret they guessed.
import { createHash, timingSafeEqual } from "node:crypto";

export function safeEqual(given: string, expected: string): boolean {
  if (!given || !expected) return false;
  const a = createHash("sha256").update(given, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

/** The token from an "Authorization: Bearer <token>" header, or null. */
export function bearerToken(header: string | null): string | null {
  const match = header ? /^Bearer\s+(\S+)\s*$/i.exec(header) : null;
  return match ? match[1] : null;
}

