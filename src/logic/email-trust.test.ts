import { describe, expect, it } from "vitest";
import { canReceiveEmail, emailVerificationStatus, mailUserFrom, signupsCheckEmail, type MailUser } from "./email-trust";

// A student who signed up with a password and opened the confirmation link we sent.
const LINKED: MailUser = {
  email: "aziza@example.com",
  emailConfirmedAt: "2026-12-01T10:05:00Z",
  isAnonymous: false,
  confirmationSentAt: "2026-12-01T10:00:00Z",
  emailChangeSentAt: null,
  pendingEmail: null,
  checkedByProvider: [],
};

describe("canReceiveEmail", () => {
  it("a real account that opened our confirmation link gets mail", () => {
    expect(canReceiveEmail(LINKED)).toBe(true);
  });

  it("demo accounts, missing addresses and unconfirmed emails never do", () => {
    expect(canReceiveEmail({ ...LINKED, isAnonymous: true })).toBe(false);
    expect(canReceiveEmail({ ...LINKED, email: null })).toBe(false);
    expect(canReceiveEmail({ ...LINKED, email: "" })).toBe(false);
    expect(canReceiveEmail({ ...LINKED, emailConfirmedAt: null })).toBe(false);
  });

  it("an email the sign-in server confirmed without sending a link (MAILER_AUTOCONFIRM) does not count", () => {
    // Anyone could have typed someone else's address: nothing proves the student reads this inbox.
    expect(canReceiveEmail({ ...LINKED, confirmationSentAt: null })).toBe(false);
  });

  it("a confirmation link sent after the email was already confirmed proves nothing", () => {
    expect(canReceiveEmail({ ...LINKED, confirmationSentAt: "2026-12-02T00:00:00Z" })).toBe(false);
  });

  it("a demo visitor who added an email and opened the email-change link gets mail", () => {
    const upgraded = { ...LINKED, confirmationSentAt: null, emailChangeSentAt: "2026-12-01T09:59:00Z" };
    expect(canReceiveEmail(upgraded)).toBe(true);
    // The change is still waiting for its link: the current address was never proven.
    expect(canReceiveEmail({ ...upgraded, pendingEmail: "other@example.com" })).toBe(false);
    // Asked for a change after the address was confirmed without a link: still not proven.
    expect(canReceiveEmail({ ...upgraded, emailChangeSentAt: "2026-12-03T00:00:00Z" })).toBe(false);
  });

  it("Google counts only for the same address, and only when Google checked it", () => {
    const google = { ...LINKED, confirmationSentAt: null, checkedByProvider: ["Aziza@Example.com"] };
    expect(canReceiveEmail(google)).toBe(true);
    expect(canReceiveEmail({ ...google, checkedByProvider: ["someone@example.com"] })).toBe(false);
  });

  it("dates that are not dates prove nothing", () => {
    expect(canReceiveEmail({ ...LINKED, confirmationSentAt: "soon" })).toBe(false);
    expect(canReceiveEmail({ ...LINKED, emailConfirmedAt: "yesterday" })).toBe(false);
  });
});

describe("mailUserFrom", () => {
  it("reads the sign-in server's user", () => {
    expect(
      mailUserFrom({
        email: "aziza@example.com",
        email_confirmed_at: "2026-12-01T10:05:00Z",
        confirmation_sent_at: "2026-12-01T10:00:00Z",
        is_anonymous: false,
        identities: [{ provider: "email", identity_data: { email: "aziza@example.com", email_verified: true } }],
      }),
    ).toEqual(LINKED);
  });

  it("keeps only provider emails the provider says it checked, never the password identity", () => {
    const user = mailUserFrom({
      email: "a@example.com",
      new_email: "b@example.com",
      email_change_sent_at: "2026-12-01T00:00:00Z",
      identities: [
        { provider: "google", identity_data: { email: "a@example.com", email_verified: true } },
        { provider: "google", identity_data: { email: "c@example.com", email_verified: false } },
        { provider: "google", identity_data: { email: 42 } },
        { provider: "email", identity_data: { email: "d@example.com", email_verified: true } },
        { provider: "google" },
      ],
    });
    expect(user).toMatchObject({ pendingEmail: "b@example.com", emailChangeSentAt: "2026-12-01T00:00:00Z", checkedByProvider: ["a@example.com"] });
  });

  it("treats missing fields as unknown, so nothing is proven", () => {
    const user = mailUserFrom({});
    expect(user).toEqual({
      email: null, emailConfirmedAt: null, isAnonymous: false, confirmationSentAt: null, emailChangeSentAt: null, pendingEmail: null, checkedByProvider: [],
    });
    expect(canReceiveEmail(user)).toBe(false);
  });
});

describe("signupsCheckEmail", () => {
  it("is true only when the sign-in server says new emails must be confirmed", () => {
    expect(signupsCheckEmail({ mailer_autoconfirm: false, external: { email: true } })).toBe(true);
    expect(signupsCheckEmail({ mailer_autoconfirm: true })).toBe(false);
  });

  it("is false when the answer is missing or odd, so a half-done setup sends nothing", () => {
    for (const odd of [null, undefined, {}, "false", { mailer_autoconfirm: "false" }, { mailer_autoconfirm: 0 }]) {
      expect(signupsCheckEmail(odd)).toBe(false);
    }
  });
});

describe("emailVerificationStatus", () => {
  it("distinguishes verified inbox ownership from auto-confirmed activation and unconfirmed accounts", () => {
    expect(emailVerificationStatus(LINKED)).toBe("verified");
    expect(emailVerificationStatus({ ...LINKED, confirmationSentAt: null })).toBe("active_unverified");
    expect(emailVerificationStatus({ ...LINKED, emailConfirmedAt: null })).toBe("unconfirmed");
  });
});
