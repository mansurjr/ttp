// Sends one email through the SMTP account in env. Server only: it reads SMTP_PASS (spec 7.5).
// It never throws. No SMTP_HOST = { status: "skipped", skipped: true }, so pages and jobs keep working.
import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { z } from "zod";
import { EMAIL_SEND } from "@/config/email";
import { readMailEnv, type MailConfig, type MailSetup } from "./config";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Reminder mail: the one-click unsubscribe address (RFC 8058), shown by Gmail and Apple Mail as "Unsubscribe". */
  oneClickUnsubscribeUrl?: string | null;
}

export type SendResult =
  | { status: "sent"; skipped: false; messageId: string | null }
  | { status: "skipped"; skipped: true; reason: "not_configured" }
  | { status: "failed"; skipped: false; errorCode: string; fatal: boolean };

/** Errors that mean the account or connection is broken: every next email in this run would fail too. */
const FATAL = new Set(["EAUTH", "ENOAUTH", "ECONFIG", "ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS", "ETLS", "EPROXY", "EREQUIRETLS"]);

const Address = z.email().max(254);

export function emailSetup(): MailSetup {
  return readMailEnv(process.env);
}

let cached: { key: string; transport: Transporter } | null = null;
let warnedInvalid = false;

function transportFor(config: MailConfig): Transporter {
  const key = JSON.stringify([config.host, config.port, config.secure, config.auth?.user ?? null, config.auth?.pass.length ?? 0]);
  if (cached?.key === key) return cached.transport;
  cached?.transport.close();
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(config.auth ? { auth: config.auth } : {}),
    // A password never goes over a plain connection: with a login, STARTTLS is required on 587.
    requireTLS: !config.secure && !!config.auth,
    tls: { minVersion: "TLSv1.2" },
    // One pooled connection with a send rate, so a reminder run stays inside the provider's limits.
    pool: true,
    maxConnections: 1,
    maxMessages: 100,
    rateDelta: 1000,
    rateLimit: EMAIL_SEND.perSecond,
    connectionTimeout: EMAIL_SEND.timeoutMs,
    greetingTimeout: EMAIL_SEND.timeoutMs,
    socketTimeout: EMAIL_SEND.timeoutMs,
  });
  cached = { key, transport };
  return transport;
}

/**
 * A short, safe code for email_log: never the provider's message, which can hold an address.
 * A refused recipient keeps its SMTP code (smtp_550 = this address will never work); everything else keeps
 * nodemailer's code, because a 5xx for a wrong login or an unverified domain is our problem, not the student's.
 */
function errorCode(error: unknown): string {
  const e = (error ?? {}) as { code?: unknown; responseCode?: unknown };
  const code = typeof e.code === "string" ? e.code : null;
  const smtp = typeof e.responseCode === "number" ? e.responseCode : null;
  const value = code === "EENVELOPE" && smtp ? `smtp_${smtp}` : (code ?? (smtp ? `smtp_${smtp}` : "unknown"));
  return /^[A-Za-z0-9_]{1,32}$/.test(value) ? value : "unknown";
}

export async function sendEmail(email: OutgoingEmail): Promise<SendResult> {
  const setup = emailSetup();
  if (!setup.ok) {
    if (setup.reason === "off") return { status: "skipped", skipped: true, reason: "not_configured" };
    if (!warnedInvalid) {
      warnedInvalid = true;
      console.error(`[email] SMTP settings are not valid: ${setup.problems.join(", ")}`);
    }
    return { status: "failed", skipped: false, errorCode: "ECONFIG", fatal: true };
  }
  if (!Address.safeParse(email.to).success) return { status: "failed", skipped: false, errorCode: "EENVELOPE", fatal: false };

  const { config } = setup;
  const headers: Record<string, string> = { "Auto-Submitted": "auto-generated" };
  if (email.oneClickUnsubscribeUrl) {
    headers["List-Unsubscribe"] = `<${email.oneClickUnsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  try {
    const info = await transportFor(config).sendMail({
      from: config.from,
      to: email.to,
      ...(config.replyTo ? { replyTo: config.replyTo } : {}),
      subject: email.subject,
      text: email.text,
      html: email.html,
      headers,
    });
    const messageId = typeof info.messageId === "string" ? info.messageId.slice(0, 200) : null;
    return { status: "sent", skipped: false, messageId };
  } catch (error) {
    const code = errorCode(error);
    console.error(`[email] send failed: ${code}`);
    return { status: "failed", skipped: false, errorCode: code, fatal: FATAL.has(code) };
  }
}
