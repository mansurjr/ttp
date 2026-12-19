import { describe, expect, it } from "vitest";
import type { MailUser } from "./email-trust";
import type { EmailLogEntry } from "./reminders";
import { welcomeDecision, welcomeKey } from "./welcome";

const NOW = new Date("2026-12-20T10:10:00Z");
const HOURS = 24;

// Signed up with a password and opened the confirmation link we sent, 5 minutes ago.
const LINKED: MailUser = {
  email: "aziza@example.com",
  emailConfirmedAt: "2026-12-20T10:05:00Z",
  isAnonymous: false,
  confirmationSentAt: "2026-12-20T10:00:00Z",
  emailChangeSentAt: null,
  pendingEmail: null,
  checkedByProvider: [],
};

// First Google sign-in: Google checked the address.
const GOOGLE: MailUser = { ...LINKED, confirmationSentAt: null, checkedByProvider: ["aziza@example.com"] };

const decide = (user: MailUser, logged: EmailLogEntry | null = null, now = NOW) =>
  welcomeDecision({ user, now, logged, maxAttempts: 3, newAccountHours: HOURS });
const row = (over: Partial<EmailLogEntry> = {}): EmailLogEntry => ({ key: "welcome:user-a", status: "sent", attempts: 1, errorCode: null, ...over });

describe("welcomeKey", () => {
  it("is one key per account", () => {
    expect(welcomeKey("user-a")).toBe("welcome:user-a");
    expect(welcomeKey("user-a")).not.toBe(welcomeKey("user-b"));
  });
});

describe("welcomeDecision", () => {
  it("a new account with a proven address gets the welcome", () => {
    expect(decide(LINKED)).toEqual({ send: true });
    expect(decide(GOOGLE)).toEqual({ send: true });
  });

  it("a guest that upgraded and opened the email-change link gets it too", () => {
    const upgraded: MailUser = { ...LINKED, confirmationSentAt: null, emailChangeSentAt: "2026-12-20T10:00:00Z" };
    expect(decide(upgraded)).toEqual({ send: true });
  });

  it("is sent once: an account already in the log never gets a second one", () => {
    expect(decide(LINKED, row())).toEqual({ send: false, reason: "already_logged" });
    expect(decide(GOOGLE, row())).toEqual({ send: false, reason: "already_logged" });
  });

  it("is not sent while another sign-in is sending it, or after a send that may have gone out", () => {
    expect(decide(LINKED, row({ status: "failed", attempts: 0, errorCode: "in_progress" }))).toEqual({ send: false, reason: "already_logged" });
    expect(decide(LINKED, row({ status: "failed", attempts: 1, errorCode: "in_progress" }))).toEqual({ send: false, reason: "already_logged" });
  });

  it("a failure that may pass is tried again, up to 3 times; a permanent refusal is not", () => {
    expect(decide(LINKED, row({ status: "failed", attempts: 1, errorCode: "ETIMEDOUT" }))).toEqual({ send: true });
    expect(decide(LINKED, row({ status: "failed", attempts: 2, errorCode: "EAUTH" }))).toEqual({ send: true });
    expect(decide(LINKED, row({ status: "skipped", attempts: 0 }))).toEqual({ send: true });
    expect(decide(LINKED, row({ status: "failed", attempts: 3, errorCode: "ETIMEDOUT" }))).toEqual({ send: false, reason: "already_logged" });
    expect(decide(LINKED, row({ status: "failed", attempts: 1, errorCode: "smtp_550" }))).toEqual({ send: false, reason: "already_logged" });
  });

  it("a retry still needs a new account: after 24 hours a failed welcome is given up", () => {
    const failed = row({ status: "failed", attempts: 1, errorCode: "ETIMEDOUT" });
    expect(decide(LINKED, failed, new Date("2026-12-21T10:06:00Z"))).toEqual({ send: false, reason: "not_new" });
  });

  it("guests never get it", () => {
    expect(decide({ ...LINKED, isAnonymous: true })).toEqual({ send: false, reason: "cannot_receive" });
    expect(decide({ ...LINKED, isAnonymous: true, email: null, emailConfirmedAt: null, confirmationSentAt: null })).toEqual({ send: false, reason: "cannot_receive" });
  });

  it("an unconfirmed email, or one confirmed without a link (MAILER_AUTOCONFIRM), never gets it", () => {
    expect(decide({ ...LINKED, emailConfirmedAt: null })).toEqual({ send: false, reason: "cannot_receive" });
    expect(decide({ ...LINKED, confirmationSentAt: null })).toEqual({ send: false, reason: "cannot_receive" });
  });

  it("an older account that signs in again does not get it", () => {
    const old: MailUser = { ...GOOGLE, emailConfirmedAt: "2026-11-01T09:00:00Z" };
    expect(decide(old)).toEqual({ send: false, reason: "not_new" });
    // Exactly 24 hours is still new; one minute later is not.
    expect(decide(LINKED, null, new Date("2026-12-21T10:05:00Z"))).toEqual({ send: true });
    expect(decide(LINKED, null, new Date("2026-12-21T10:06:00Z"))).toEqual({ send: false, reason: "not_new" });
  });
});
