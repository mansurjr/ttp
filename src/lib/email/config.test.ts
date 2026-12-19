import { describe, expect, it } from "vitest";
import { readMailEnv, siteUrlFrom } from "./config";
import { bearerToken, safeEqual } from "./secret";

describe("readMailEnv", () => {
  it("is off without SMTP_HOST, so sending is skipped", () => {
    expect(readMailEnv({})).toEqual({ ok: false, reason: "off", problems: [] });
    expect(readMailEnv({ SMTP_HOST: "  ", SMTP_USER: "u", SMTP_PASS: "p" })).toMatchObject({ ok: false, reason: "off" });
  });

  it("uses port 587 with STARTTLS and our sender by default", () => {
    const setup = readMailEnv({ SMTP_HOST: "smtp.example.com", SMTP_USER: "resend", SMTP_PASS: "secret" });
    expect(setup).toEqual({
      ok: true,
      config: {
        host: "smtp.example.com", port: 587, secure: false, auth: { user: "resend", pass: "secret" },
        from: "TopTierPrep AI <noreply@ttprep.si>", replyTo: null, logoUrl: null,
      },
    });
  });

  it("port 465 means TLS from the start, unless SMTP_SECURE says otherwise", () => {
    const tls = readMailEnv({ SMTP_HOST: "smtp.example.com", SMTP_PORT: "465", SMTP_USER: "u", SMTP_PASS: "p" });
    expect(tls.ok && tls.config.secure).toBe(true);
    const forced = readMailEnv({ SMTP_HOST: "smtp.example.com", SMTP_PORT: "2525", SMTP_SECURE: "true", SMTP_USER: "u", SMTP_PASS: "p" });
    expect(forced.ok && forced.config).toMatchObject({ port: 2525, secure: true });
  });

  it("reads the sender, reply address and logo", () => {
    const setup = readMailEnv({
      SMTP_HOST: "smtp.example.com", EMAIL_FROM: "TopTierPrep AI <hello@ttprep.si>", EMAIL_REPLY_TO: "team@ttprep.si",
      EMAIL_LOGO_URL: "https://ttprep.si/brand/logo.png",
    });
    expect(setup.ok && setup.config).toMatchObject({ from: "TopTierPrep AI <hello@ttprep.si>", replyTo: "team@ttprep.si", logoUrl: "https://ttprep.si/brand/logo.png", auth: null });
  });

  it("names the wrong settings without their values", () => {
    const setup = readMailEnv({ SMTP_HOST: "smtp.example.com", SMTP_PORT: "abc", EMAIL_FROM: "not an address", SMTP_PASS: "hunter2" });
    expect(setup.ok).toBe(false);
    if (setup.ok) return;
    expect(setup.reason).toBe("invalid");
    expect(setup.problems).toEqual(expect.arrayContaining(["SMTP_PORT", "EMAIL_FROM"]));
    expect(JSON.stringify(setup)).not.toContain("hunter2");
    expect(readMailEnv({ SMTP_HOST: "smtp.example.com", SMTP_PASS: "only-a-password" })).toMatchObject({ ok: false, problems: ["SMTP_USER", "SMTP_PASS"] });
    expect(readMailEnv({ SMTP_HOST: "smtp.example.com", EMAIL_LOGO_URL: "http://plain.http/logo.png" })).toMatchObject({ ok: false, problems: ["EMAIL_LOGO_URL"] });
  });
});

describe("siteUrlFrom", () => {
  it("prefers SITE_URL, then the request origin", () => {
    expect(siteUrlFrom({ SITE_URL: "https://ttprep.si/" }, "http://web:3000")).toBe("https://ttprep.si");
    expect(siteUrlFrom({}, "http://localhost:3000")).toBe("http://localhost:3000");
    expect(siteUrlFrom({ SITE_URL: "not a url" }, null)).toBeNull();
  });
});

describe("safeEqual", () => {
  it("compares secrets of any length without leaking where they differ", () => {
    expect(safeEqual("a".repeat(64), "a".repeat(64))).toBe(true);
    expect(safeEqual("a".repeat(64), `${"a".repeat(63)}b`)).toBe(false);
    expect(safeEqual("short", "a much longer value")).toBe(false);
    expect(safeEqual("", "")).toBe(false);
  });
});

describe("bearerToken", () => {
  it("reads the token from an Authorization header", () => {
    expect(bearerToken("Bearer abc123")).toBe("abc123");
    expect(bearerToken("bearer abc123 ")).toBe("abc123");
    expect(bearerToken("Basic abc123")).toBeNull();
    expect(bearerToken("Bearer")).toBeNull();
    expect(bearerToken(null)).toBeNull();
  });
});
