// Sign-in and sign-up (spec F2): form checks, safe "next" links, error mapping, origin and the try limit.
import { describe, expect, it } from "vitest";
import { authText } from "@/content/auth";
import {
  addressError,
  authErrorKey,
  authPageFrom,
  googleJoinedUnprovenAccount,
  googleSignInAllowed,
  originFromHeaders,
  parseSignIn,
  parseSignUp,
  safeNextPath,
  takeAttempt,
  takeAttempts,
  visitorAddress,
} from "./auth-form";

const e = authText.errors;

describe("parseSignIn", () => {
  it("accepts an email and a password, and cleans the email", () => {
    expect(parseSignIn({ email: "  Aziza@Example.COM ", password: "secret-pass" })).toEqual({
      ok: true,
      data: { email: "aziza@example.com", password: "secret-pass" },
    });
  });

  it("keeps the password exactly as typed, spaces too", () => {
    const result = parseSignIn({ email: "a@example.com", password: " pass word " });
    expect(result).toMatchObject({ ok: true, data: { password: " pass word " } });
  });

  it("asks for a missing email and password", () => {
    expect(parseSignIn({ email: "", password: "" })).toEqual({ ok: false, errors: { email: e.emailRequired, password: e.passwordRequired } });
    expect(parseSignIn({})).toEqual({ ok: false, errors: { email: e.emailRequired, password: e.passwordRequired } });
  });

  it("rejects an email that is not an email", () => {
    expect(parseSignIn({ email: "aziza@", password: "secret-pass" })).toEqual({ ok: false, errors: { email: e.emailInvalid } });
    expect(parseSignIn({ email: "not an email", password: "secret-pass" })).toMatchObject({ ok: false, errors: { email: e.emailInvalid } });
  });

  it("does not ask for 8 characters at sign-in: that is a sign-up rule", () => {
    expect(parseSignIn({ email: "a@example.com", password: "short" }).ok).toBe(true);
  });

  it("rejects a password longer than 72 bytes", () => {
    expect(parseSignIn({ email: "a@example.com", password: "x".repeat(73) })).toEqual({ ok: false, errors: { password: e.passwordLong(72) } });
  });
});

describe("parseSignUp", () => {
  it("accepts email, password and an optional first name", () => {
    expect(parseSignUp({ email: "New@Example.com", password: "12345678", firstName: "  Aziza " })).toEqual({
      ok: true,
      data: { email: "new@example.com", password: "12345678", firstName: "Aziza" },
    });
  });

  it("leaves out a blank first name", () => {
    expect(parseSignUp({ email: "new@example.com", password: "12345678", firstName: "   " })).toEqual({
      ok: true,
      data: { email: "new@example.com", password: "12345678" },
    });
  });

  it("needs 8 to 72 characters for the password", () => {
    expect(parseSignUp({ email: "new@example.com", password: "1234567" })).toEqual({ ok: false, errors: { password: e.passwordShort(8) } });
    expect(parseSignUp({ email: "new@example.com", password: "x".repeat(72) }).ok).toBe(true);
    expect(parseSignUp({ email: "new@example.com", password: "x".repeat(73) })).toEqual({ ok: false, errors: { password: e.passwordLong(72) } });
  });

  it("counts bytes, not letters, for the upper limit (bcrypt reads 72 bytes)", () => {
    // 37 two-byte letters = 74 bytes.
    expect(parseSignUp({ email: "new@example.com", password: "ж".repeat(37) })).toMatchObject({ ok: false, errors: { password: e.passwordLong(72) } });
  });

  it("keeps the first name at 40 letters or less", () => {
    expect(parseSignUp({ email: "new@example.com", password: "12345678", firstName: "a".repeat(41) })).toEqual({
      ok: false,
      errors: { firstName: e.firstNameLong(40) },
    });
  });

  it("shows one message per field", () => {
    const result = parseSignUp({ email: "", password: "1", firstName: "a".repeat(41) });
    expect(result).toEqual({ ok: false, errors: { email: e.emailRequired, password: e.passwordShort(8), firstName: e.firstNameLong(40) } });
  });
});

describe("safeNextPath", () => {
  it("keeps a same-site path with its query and hash", () => {
    expect(safeNextPath("/matches")).toBe("/matches");
    expect(safeNextPath("/universities/hkust?tab=cost#xray")).toBe("/universities/hkust?tab=cost#xray");
  });

  it("goes to Home when there is no next", () => {
    expect(safeNextPath(undefined)).toBe("/dashboard");
    expect(safeNextPath("")).toBe("/dashboard");
    expect(safeNextPath(["/matches"])).toBe("/dashboard");
  });

  it("never leaves the site", () => {
    for (const bad of [
      "//evil.example",
      "//evil.example/path",
      "/\\evil.example",
      "\\\\evil.example",
      "https://evil.example",
      "http:/evil.example",
      "javascript:alert(1)",
      "evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/ /evil.example",
      "/a\\b",
    ]) {
      expect(safeNextPath(bad), bad).toBe("/dashboard");
    }
  });

  it("does not send the student back to a sign-in page", () => {
    expect(safeNextPath("/signin")).toBe("/dashboard");
    expect(safeNextPath("/signup?next=/matches")).toBe("/dashboard");
    expect(safeNextPath("/auth/callback?code=1")).toBe("/dashboard");
  });

  it("uses the fallback it is given", () => {
    expect(safeNextPath("//evil.example", "/")).toBe("/");
  });

  it("rejects very long links", () => {
    expect(safeNextPath(`/${"a".repeat(600)}`)).toBe("/dashboard");
  });

  it("never leaves the site through . or .. parts, which a browser folds into //", () => {
    for (const bad of [
      "/..//evil.example",
      "/.//evil.example",
      "/%2e%2e//evil.example",
      "/%2e//evil.example",
      "/%2E%2E//evil.example",
      "/.%2e//evil.example",
      "/%2e.//evil.example",
      "/a/..//evil.example",
      "/a/b/../..//evil.example",
      "/a/.//evil.example",
      "/./matches",
      "/a/../matches",
      "/..",
    ]) {
      expect(safeNextPath(bad), bad).toBe("/dashboard");
    }
  });

  it("keeps names that only contain dots", () => {
    expect(safeNextPath("/files/report.v2")).toBe("/files/report.v2");
    expect(safeNextPath("/...")).toBe("/...");
    expect(safeNextPath("/matches?from=/../x")).toBe("/matches?from=/../x");
  });

  it("never returns a link that starts like another site's address", () => {
    for (const input of [
      "/..//evil.example",
      "/%2e%2e/%2e%2e//evil.example",
      "/%2f%2fevil.example",
      "/%5cevil.example",
      "/a/..//evil.example?x=1#y",
      "/matches",
    ]) {
      const out = safeNextPath(input);
      expect(out.startsWith("/"), input).toBe(true);
      expect(out.startsWith("//"), input).toBe(false);
      expect(out.startsWith("/\\"), input).toBe(false);
    }
  });
});

describe("authErrorKey", () => {
  it("maps the sign-in server's error codes to plain messages", () => {
    expect(authErrorKey({ code: "invalid_credentials", status: 400 })).toBe("wrongCredentials");
    expect(authErrorKey({ code: "user_already_exists", status: 422 })).toBe("emailUsed");
    expect(authErrorKey({ code: "email_exists", status: 422 })).toBe("emailUsed");
    expect(authErrorKey({ code: "weak_password", status: 422 })).toBe("weakPassword");
    expect(authErrorKey({ code: "over_request_rate_limit", status: 429 })).toBe("tooManyTries");
    expect(authErrorKey({ code: "email_not_confirmed", status: 400 })).toBe("emailNotConfirmed");
    expect(authErrorKey({ code: "email_address_invalid", status: 400 })).toBe("emailInvalid");
    expect(authErrorKey({ code: "signup_disabled", status: 422 })).toBe("signUpClosed");
  });

  it("treats any 429 as too many tries, even without a code", () => {
    expect(authErrorKey({ status: 429 })).toBe("tooManyTries");
  });

  it("falls back to a generic message for anything else", () => {
    expect(authErrorKey({ code: "unexpected_failure", status: 500 })).toBe("generic");
    expect(authErrorKey({})).toBe("generic");
    expect(authErrorKey(null)).toBe("generic");
  });
});

describe("originFromHeaders", () => {
  it("prefers the forwarded host and protocol (the app runs behind nginx)", () => {
    expect(originFromHeaders({ host: "0.0.0.0:3000", forwardedHost: "app.example.org", forwardedProto: "https" })).toBe("https://app.example.org");
  });

  it("takes the first value of a list", () => {
    expect(originFromHeaders({ forwardedHost: "app.example.org, proxy.internal", forwardedProto: "https,http" })).toBe("https://app.example.org");
  });

  it("uses http for localhost and https elsewhere when no protocol is sent", () => {
    expect(originFromHeaders({ host: "localhost:3000" })).toBe("http://localhost:3000");
    expect(originFromHeaders({ host: "127.0.0.1:3000" })).toBe("http://127.0.0.1:3000");
    expect(originFromHeaders({ host: "app.example.org" })).toBe("https://app.example.org");
  });

  it("refuses a host that is not a host name", () => {
    expect(originFromHeaders({ host: "evil.example/path" })).toBeNull();
    expect(originFromHeaders({ host: "a@evil.example" })).toBeNull();
    expect(originFromHeaders({ host: "" })).toBeNull();
    expect(originFromHeaders({})).toBeNull();
  });

  it("ignores a protocol that is not http or https", () => {
    expect(originFromHeaders({ host: "app.example.org", forwardedProto: "javascript" })).toBe("https://app.example.org");
  });
});

describe("takeAttempt", () => {
  const limit = { attempts: 3, windowMs: 1_000 };

  it("allows tries until the limit, then refuses", () => {
    const first = takeAttempt([], 100, limit);
    expect(first).toEqual({ allowed: true, attempts: [100] });
    const third = takeAttempt([100, 200], 300, limit);
    expect(third).toEqual({ allowed: true, attempts: [100, 200, 300] });
    expect(takeAttempt([100, 200, 300], 400, limit)).toEqual({ allowed: false, attempts: [100, 200, 300] });
  });

  it("forgets tries older than the window", () => {
    expect(takeAttempt([100, 200, 300], 1_150, limit)).toEqual({ allowed: true, attempts: [200, 300, 1_150] });
  });

  it("does not change the list it was given", () => {
    const previous = [100];
    takeAttempt(previous, 200, limit);
    expect(previous).toEqual([100]);
  });
});

describe("takeAttempts", () => {
  const two = { attempts: 2, windowMs: 1_000 };
  const three = { attempts: 3, windowMs: 1_000 };

  it("counts the try in every list when every limit allows it", () => {
    expect(takeAttempts([{ times: [100], limit: two }, { times: [], limit: three }], 200)).toEqual({ allowed: true, times: [[100, 200], [200]] });
  });

  it("refuses when any one limit is reached, and then counts the try nowhere", () => {
    expect(takeAttempts([{ times: [100, 150], limit: two }, { times: [100], limit: three }], 200)).toEqual({ allowed: false, times: [[100, 150], [100]] });
  });

  it("forgets tries older than each window", () => {
    expect(takeAttempts([{ times: [100, 150], limit: two }], 1_120)).toEqual({ allowed: true, times: [[150, 1_120]] });
  });

  it("does not change the lists it was given", () => {
    const times = [100];
    takeAttempts([{ times, limit: two }], 200);
    expect(times).toEqual([100]);
  });
});

describe("visitorAddress", () => {
  it("takes the last X-Forwarded-For entry, the one nginx adds; earlier ones come from the visitor", () => {
    expect(visitorAddress("203.0.113.7, 198.51.100.1")).toBe("198.51.100.1");
    expect(visitorAddress(" 198.51.100.1 ")).toBe("198.51.100.1");
    expect(visitorAddress("2001:db8::1")).toBe("2001:db8::1");
  });

  it("uses one shared name when there is no address", () => {
    expect(visitorAddress(null)).toBe("local");
    expect(visitorAddress(undefined)).toBe("local");
    expect(visitorAddress("")).toBe("local");
    expect(visitorAddress("203.0.113.7, ")).toBe("local");
  });

  it("does not keep a value too long to be an address", () => {
    expect(visitorAddress("x".repeat(100))).toBe("local");
  });
});

describe("googleSignInAllowed", () => {
  it("allows Google when the sign-in server has it on", () => {
    expect(googleSignInAllowed({ external: { google: true }, mailer_autoconfirm: false })).toBe(true);
  });

  it("allows Google while emails are confirmed without a check (the callback checks each sign-in instead)", () => {
    expect(googleSignInAllowed({ external: { google: true }, mailer_autoconfirm: true })).toBe(true);
  });

  it("refuses Google when the sign-in server has it off", () => {
    expect(googleSignInAllowed({ external: { google: false }, mailer_autoconfirm: false })).toBe(false);
  });

  it("refuses Google when the settings are missing or look wrong", () => {
    expect(googleSignInAllowed(null)).toBe(false);
    expect(googleSignInAllowed("on")).toBe(false);
    expect(googleSignInAllowed({})).toBe(false);
    expect(googleSignInAllowed({ external: { google: true } })).toBe(false);
    expect(googleSignInAllowed({ external: { google: "true" }, mailer_autoconfirm: false })).toBe(false);
  });
});

describe("authPageFrom and addressError", () => {
  it("a Google error goes back to the page it came from; anything else is sign in", () => {
    expect(authPageFrom("signup")).toBe("signup");
    expect(authPageFrom("signin")).toBe("signin");
    expect(authPageFrom("https://evil.example")).toBe("signin");
    expect(authPageFrom(null)).toBe("signin");
  });

  it("only known error codes show a message", () => {
    expect(addressError("google_off")).toBe(authText.errors.googleOff);
    expect(addressError("oauth")).toBe(authText.errors.oauth);
    expect(addressError("constructor")).toBeUndefined();
    expect(addressError(["oauth"])).toBeUndefined();
  });
});

describe("googleJoinedUnprovenAccount", () => {
  const google = { provider: "google", created_at: "2026-12-20T10:00:00Z" };
  const passwordEarlier = { provider: "email", created_at: "2026-12-19T10:00:00Z" };
  const passwordLater = { provider: "email", created_at: "2026-12-21T10:00:00Z" };

  it("stops a Google sign-in joined to an older password account whose email was never proven", () => {
    expect(googleJoinedUnprovenAccount({ confirmation_sent_at: null, identities: [passwordEarlier, google] })).toBe(true);
  });

  it("lets it in when the email was proven by a link we sent", () => {
    expect(googleJoinedUnprovenAccount({ confirmation_sent_at: "2026-12-19T10:01:00Z", identities: [passwordEarlier, google] })).toBe(false);
  });

  it("lets in a plain Google account and one that added a password later", () => {
    expect(googleJoinedUnprovenAccount({ identities: [google] })).toBe(false);
    expect(googleJoinedUnprovenAccount({ confirmation_sent_at: null, identities: [google, passwordLater] })).toBe(false);
  });

  it("treats missing dates or an unreadable user as unsafe", () => {
    expect(googleJoinedUnprovenAccount({ identities: [{ provider: "email" }, google] })).toBe(true);
    expect(googleJoinedUnprovenAccount(null)).toBe(true);
    expect(googleJoinedUnprovenAccount({ identities: "x" })).toBe(true);
  });

  it("shows a plain message for the stopped case", () => {
    expect(addressError("google_taken")).toBe(e.googleTaken);
  });
});
