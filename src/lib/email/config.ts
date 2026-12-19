// Reads the SMTP settings from env. Any provider works (Resend, Brevo, Postmark, Amazon SES, Namecheap...):
// they all speak SMTP. No SMTP_HOST = email is off, and sending is skipped, never an error (the app keeps working).
// Pure: env in, settings out, so it is tested without a server. Secrets are never logged or returned to a client.
import { z } from "zod";
import { EMAIL_DEFAULT_FROM } from "@/config/email";

export interface MailConfig {
  host: string;
  port: number;
  /** true = TLS from the first byte (port 465). false = STARTTLS on 587 or 25, which nodemailer requires here. */
  secure: boolean;
  auth: { user: string; pass: string } | null;
  from: string;
  replyTo: string | null;
  logoUrl: string | null;
}

export type MailEnv = Record<string, string | undefined>;

export type MailSetup = { ok: true; config: MailConfig } | { ok: false; reason: "off" | "invalid"; problems: string[] };

const blank = (v: string | undefined) => (v == null || v.trim() === "" ? undefined : v.trim());

/** "Name <a@b.c>" or "a@b.c". */
const ADDRESS = /^(?:[^<>\r\n]{1,80}\s<[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/;

const Env = z.object({
  SMTP_HOST: z.string().min(1).max(253).regex(/^[A-Za-z0-9.-]+$/, "SMTP_HOST must be a host name"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(["true", "false"]).optional(),
  SMTP_USER: z.string().max(320).optional(),
  SMTP_PASS: z.string().max(1000).optional(),
  EMAIL_FROM: z.string().max(200).regex(ADDRESS, "EMAIL_FROM must look like Name <noreply@your.domain>").default(EMAIL_DEFAULT_FROM),
  EMAIL_REPLY_TO: z.email().max(254).optional(),
  EMAIL_LOGO_URL: z.url({ protocol: /^https$/ }).max(500).optional(),
});

export function readMailEnv(env: MailEnv): MailSetup {
  const values = Object.fromEntries(Object.keys(Env.shape).map((k) => [k, blank(env[k])]));
  if (!values.SMTP_HOST) return { ok: false, reason: "off", problems: [] };
  const parsed = Env.safeParse(values);
  // Only the names of the wrong settings, never their values (they can hold a password).
  if (!parsed.success) return { ok: false, reason: "invalid", problems: [...new Set(parsed.error.issues.map((i) => String(i.path[0])))] };
  const e = parsed.data;
  if (!!e.SMTP_USER !== !!e.SMTP_PASS) return { ok: false, reason: "invalid", problems: ["SMTP_USER", "SMTP_PASS"] };
  return {
    ok: true,
    config: {
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      secure: e.SMTP_SECURE ? e.SMTP_SECURE === "true" : e.SMTP_PORT === 465,
      auth: e.SMTP_USER && e.SMTP_PASS ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : null,
      from: e.EMAIL_FROM,
      replyTo: e.EMAIL_REPLY_TO ?? null,
      logoUrl: e.EMAIL_LOGO_URL ?? null,
    },
  };
}

/**
 * The site address used in email links. SITE_URL wins (links must not depend on who called the cron job),
 * then the request's own origin. null = no usable address.
 */
export function siteUrlFrom(env: MailEnv, requestOrigin: string | null): string | null {
  for (const candidate of [blank(env.SITE_URL), requestOrigin]) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
    } catch {
      // Not a URL: try the next one.
    }
  }
  return null;
}
