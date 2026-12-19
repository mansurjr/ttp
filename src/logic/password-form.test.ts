// Account and password forms (spec F2, 7.5): new password checks, the reset request, the email switches,
// the delete confirmation, the masked email on the stop page, the stop token and the reset-link session.
import { describe, expect, it } from "vitest";
import { accountText } from "@/content/account";
import {
  isDeleteConfirmed,
  isResetSession,
  maskEmail,
  parseChangePassword,
  parseEmailSetting,
  parseNewPassword,
  parseResetRequest,
  parseUnsubscribeToken,
} from "./password-form";

const e = accountText.errors;

describe("parseNewPassword", () => {
  it("accepts a password typed twice, exactly as typed", () => {
    expect(parseNewPassword({ password: " new pass 1 ", confirm: " new pass 1 " })).toEqual({ ok: true, data: { password: " new pass 1 " } });
  });

  it("needs 8 to 72 bytes", () => {
    expect(parseNewPassword({ password: "1234567", confirm: "1234567" })).toEqual({ ok: false, errors: { password: e.passwordShort(8) } });
    expect(parseNewPassword({ password: "x".repeat(72), confirm: "x".repeat(72) }).ok).toBe(true);
    expect(parseNewPassword({ password: "x".repeat(73), confirm: "x".repeat(73) })).toEqual({ ok: false, errors: { password: e.passwordLong(72) } });
    // "ж" is 2 bytes: 36 of them is 72 bytes; one more is too long for the sign-in server.
    expect(parseNewPassword({ password: "ж".repeat(36), confirm: "ж".repeat(36) }).ok).toBe(true);
    expect(parseNewPassword({ password: "ж".repeat(37), confirm: "ж".repeat(37) }).ok).toBe(false);
  });

  it("asks to repeat the password, and says when the two differ", () => {
    expect(parseNewPassword({ password: "12345678", confirm: "" })).toEqual({ ok: false, errors: { confirm: e.confirmRequired } });
    expect(parseNewPassword({ password: "12345678", confirm: "12345679" })).toEqual({ ok: false, errors: { confirm: e.mismatch } });
  });

  it("treats missing or wrong-typed fields as empty", () => {
    expect(parseNewPassword({})).toEqual({ ok: false, errors: { password: e.passwordShort(8), confirm: e.confirmRequired } });
    expect(parseNewPassword({ password: 12345678, confirm: ["12345678"] })).toMatchObject({ ok: false });
  });
});

describe("parseChangePassword", () => {
  it("needs the current password and a new one typed twice", () => {
    expect(parseChangePassword({ current: "old-pass", password: "new-pass-1", confirm: "new-pass-1" })).toEqual({
      ok: true,
      data: { current: "old-pass", password: "new-pass-1" },
    });
    expect(parseChangePassword({ current: "", password: "new-pass-1", confirm: "new-pass-1" })).toEqual({ ok: false, errors: { current: e.currentRequired } });
  });

  it("refuses a new password that is the same as the current one", () => {
    expect(parseChangePassword({ current: "same-pass-1", password: "same-pass-1", confirm: "same-pass-1" })).toEqual({
      ok: false,
      errors: { password: e.sameAsCurrent },
    });
  });

  it("shows every field error at once", () => {
    expect(parseChangePassword({ current: "", password: "short", confirm: "other" })).toEqual({
      ok: false,
      errors: { current: e.currentRequired, password: e.passwordShort(8), confirm: e.mismatch },
    });
  });
});

describe("parseResetRequest", () => {
  it("cleans the email", () => {
    expect(parseResetRequest({ email: "  Aziza@Example.COM " })).toEqual({ ok: true, data: { email: "aziza@example.com" } });
  });

  it("asks for a missing or broken email", () => {
    expect(parseResetRequest({ email: "" })).toEqual({ ok: false, errors: { email: e.emailRequired } });
    expect(parseResetRequest({})).toEqual({ ok: false, errors: { email: e.emailRequired } });
    expect(parseResetRequest({ email: "aziza@" })).toEqual({ ok: false, errors: { email: e.emailInvalid } });
    expect(parseResetRequest({ email: `${"a".repeat(250)}@x.io` })).toEqual({ ok: false, errors: { email: e.emailInvalid } });
  });
});

describe("parseEmailSetting", () => {
  it("accepts one of the two switches and on or off", () => {
    expect(parseEmailSetting({ setting: "reminders", on: true })).toEqual({ setting: "reminders", on: true });
    expect(parseEmailSetting({ setting: "digest", on: false })).toEqual({ setting: "digest", on: false });
  });

  it("refuses anything else", () => {
    expect(parseEmailSetting({ setting: "marketing", on: true })).toBeNull();
    expect(parseEmailSetting({ setting: "reminders", on: "true" })).toBeNull();
    expect(parseEmailSetting({ setting: "reminders", on: true, user_id: "someone-else" })).toBeNull();
    expect(parseEmailSetting(null)).toBeNull();
  });
});

describe("isDeleteConfirmed", () => {
  it("needs the word, in any case, with spaces around it allowed", () => {
    expect(isDeleteConfirmed("DELETE", "DELETE")).toBe(true);
    expect(isDeleteConfirmed("  delete ", "DELETE")).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isDeleteConfirmed("", "DELETE")).toBe(false);
    expect(isDeleteConfirmed("DELET", "DELETE")).toBe(false);
    expect(isDeleteConfirmed("DELETE NOW", "DELETE")).toBe(false);
    expect(isDeleteConfirmed(undefined, "DELETE")).toBe(false);
    expect(isDeleteConfirmed(["DELETE"], "DELETE")).toBe(false);
  });
});

describe("maskEmail", () => {
  it("keeps the first letter of the name and the domain, and the ending", () => {
    expect(maskEmail("aziza@gmail.com")).toBe("a***@g***.com");
    expect(maskEmail("Bob.Smith@mail.example.co.uk")).toBe("b***@m***.uk");
  });

  it("never shows more than the first letters, even for short emails", () => {
    expect(maskEmail("a@b.io")).toBe("a***@b***.io");
  });

  it("hides an address it cannot read", () => {
    expect(maskEmail("not-an-email")).toBe("***");
    expect(maskEmail("")).toBe("***");
    expect(maskEmail(null)).toBe("***");
  });
});

describe("parseUnsubscribeToken", () => {
  it("accepts a long random token, a UUID too", () => {
    expect(parseUnsubscribeToken("3f2b8c1e-6d4a-4b7e-9a10-2c5d8e7f6a1b")).toBe("3f2b8c1e-6d4a-4b7e-9a10-2c5d8e7f6a1b");
    expect(parseUnsubscribeToken("Zx9_kQ-1".repeat(4))).toBe("Zx9_kQ-1".repeat(4));
  });

  it("refuses short, long, odd or missing values", () => {
    expect(parseUnsubscribeToken("short")).toBeNull();
    expect(parseUnsubscribeToken("a".repeat(129))).toBeNull();
    expect(parseUnsubscribeToken("abc def ghi jkl mno pqr")).toBeNull();
    expect(parseUnsubscribeToken("' or 1=1 --aaaaaaaaaaaaaa")).toBeNull();
    expect(parseUnsubscribeToken(["3f2b8c1e-6d4a-4b7e-9a10-2c5d8e7f6a1b"])).toBeNull();
    expect(parseUnsubscribeToken(undefined)).toBeNull();
  });
});

describe("isResetSession", () => {
  const now = 1_800_000_000;

  it("is true right after opening a reset or one-time link", () => {
    expect(isResetSession([{ method: "recovery", timestamp: now - 60 }], now)).toBe(true);
    expect(isResetSession([{ method: "otp", timestamp: now - 29 * 60 }], now)).toBe(true);
  });

  it("is false for a password sign-in, an old link, or no claim", () => {
    expect(isResetSession([{ method: "password", timestamp: now - 10 }], now)).toBe(false);
    expect(isResetSession([{ method: "recovery", timestamp: now - 31 * 60 }], now)).toBe(false);
    expect(isResetSession([], now)).toBe(false);
    expect(isResetSession(undefined, now)).toBe(false);
    expect(isResetSession("recovery", now)).toBe(false);
  });

  it("is false for a time in the future", () => {
    expect(isResetSession([{ method: "recovery", timestamp: now + 3600 }], now)).toBe(false);
  });

  it("looks at every sign-in method of the session", () => {
    expect(isResetSession([{ method: "password", timestamp: now - 7200 }, { method: "recovery", timestamp: now - 5 }], now)).toBe(true);
  });
});
