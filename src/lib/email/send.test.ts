import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// vi.mock is hoisted above the imports, so the server-only guard and the SMTP library are fakes when send.ts loads.
vi.mock("server-only", () => ({}));
const sendMail = vi.fn();
const createTransport = vi.fn(() => ({ sendMail, close: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport } }));

const { sendEmail } = await import("./send");

const MAIL = { to: "aziza@example.com", subject: "MIT: deadline closes in 7 days", html: "<p>Hi</p>", text: "Hi" };
const KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM", "EMAIL_REPLY_TO", "EMAIL_LOGO_URL"];

describe("sendEmail", () => {
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => {
    for (const k of KEYS) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
    sendMail.mockReset();
    createTransport.mockClear();
  });
  afterEach(() => {
    for (const k of KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("skips without SMTP_HOST and never opens a connection", async () => {
    expect(await sendEmail(MAIL)).toEqual({ status: "skipped", skipped: true, reason: "not_configured" });
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("sends from our domain with reply-to and the one-click unsubscribe headers", async () => {
    Object.assign(process.env, { SMTP_HOST: "smtp.example.com", SMTP_USER: "u", SMTP_PASS: "p", EMAIL_REPLY_TO: "team@ttprep.si" });
    sendMail.mockResolvedValue({ messageId: "<abc@ttprep.si>" });
    const result = await sendEmail({ ...MAIL, oneClickUnsubscribeUrl: "https://ttprep.si/unsubscribe/one-click?token=t" });
    expect(result).toEqual({ status: "sent", skipped: false, messageId: "<abc@ttprep.si>" });
    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ host: "smtp.example.com", port: 587, secure: false, requireTLS: true, pool: true }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: "TopTierPrep AI <noreply@ttprep.si>",
      to: "aziza@example.com",
      replyTo: "team@ttprep.si",
      text: "Hi",
      html: "<p>Hi</p>",
      headers: {
        "Auto-Submitted": "auto-generated",
        "List-Unsubscribe": "<https://ttprep.si/unsubscribe/one-click?token=t>",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }));
  });

  it("keeps a refused address as an SMTP code and a broken login as fatal, without the provider's text", async () => {
    Object.assign(process.env, { SMTP_HOST: "smtp.example.com", SMTP_USER: "u", SMTP_PASS: "p" });
    sendMail.mockRejectedValueOnce(Object.assign(new Error("550 aziza@example.com does not exist"), { code: "EENVELOPE", responseCode: 550 }));
    expect(await sendEmail(MAIL)).toEqual({ status: "failed", skipped: false, errorCode: "smtp_550", fatal: false });
    sendMail.mockRejectedValueOnce(Object.assign(new Error("535 bad login"), { code: "EAUTH", responseCode: 535 }));
    expect(await sendEmail(MAIL)).toEqual({ status: "failed", skipped: false, errorCode: "EAUTH", fatal: true });
  });

  it("fails without sending when the settings or the address are wrong", async () => {
    Object.assign(process.env, { SMTP_HOST: "smtp.example.com", SMTP_PORT: "not-a-port" });
    expect(await sendEmail(MAIL)).toMatchObject({ status: "failed", errorCode: "ECONFIG", fatal: true });
    process.env.SMTP_PORT = "587";
    expect(await sendEmail({ ...MAIL, to: "not an address" })).toMatchObject({ status: "failed", errorCode: "EENVELOPE" });
    expect(sendMail).not.toHaveBeenCalled();
  });
});
