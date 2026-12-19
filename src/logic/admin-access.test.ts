// Who may open the admin panel (user decision, 20 Dec 2026). An email alone never makes an admin.
import { describe, expect, it } from "vitest";
import { devPreviewOn, isAdminUser, isLoopbackHost, parseAdminList, type AdminUserLike } from "./admin-access";

const OWNER_ID = "8f3c2a1e-4b5d-4c6e-9f70-1a2b3c4d5e6f";
const OTHER_ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

const LIST = parseAdminList({ ADMIN_USER_IDS: OWNER_ID, ADMIN_GOOGLE_EMAILS: "Owner@Gmail.com" });

// The owner, signed up with Google: Google checked the address.
const GOOGLE_OWNER: AdminUserLike = {
  id: OTHER_ID,
  email: "owner@gmail.com",
  is_anonymous: false,
  app_metadata: { provider: "google" },
  identities: [{ provider: "google", identity_data: { email: "owner@gmail.com", email_verified: true } }],
};

describe("parseAdminList", () => {
  it("reads comma-separated IDs and emails, trims them and ignores case", () => {
    const list = parseAdminList({ ADMIN_USER_IDS: ` ${OWNER_ID.toUpperCase()} ,, ${OTHER_ID}`, ADMIN_GOOGLE_EMAILS: " A@Gmail.com ,b@example.com" });
    expect([...list.userIds]).toEqual([OWNER_ID, OTHER_ID]);
    expect([...list.googleEmails]).toEqual(["a@gmail.com", "b@example.com"]);
  });

  it("missing or empty settings mean nobody is admin", () => {
    for (const env of [{}, { ADMIN_USER_IDS: "", ADMIN_GOOGLE_EMAILS: "" }, { ADMIN_USER_IDS: " , ", ADMIN_GOOGLE_EMAILS: "," }]) {
      const list = parseAdminList(env);
      expect(list.userIds.size).toBe(0);
      expect(list.googleEmails.size).toBe(0);
      expect(isAdminUser(GOOGLE_OWNER, list)).toBe(false);
    }
  });

  it("drops entries that are not an ID or an email, never widening the list", () => {
    const list = parseAdminList({ ADMIN_USER_IDS: "*, all, 123", ADMIN_GOOGLE_EMAILS: "*, gmail.com, @gmail.com" });
    expect(list.userIds.size).toBe(0);
    expect(list.googleEmails.size).toBe(0);
  });
});

describe("isAdminUser", () => {
  it("a listed user ID is admin, whatever the sign-in method", () => {
    expect(isAdminUser({ id: OWNER_ID, email: "owner@example.com", identities: [{ provider: "email" }] }, LIST)).toBe(true);
    expect(isAdminUser({ id: OWNER_ID.toUpperCase() }, LIST)).toBe(true);
  });

  it("a listed email signed in with Google for that address is admin", () => {
    expect(isAdminUser(GOOGLE_OWNER, LIST)).toBe(true);
    // Google says "Owner@gmail.com": case does not matter.
    expect(isAdminUser({ ...GOOGLE_OWNER, identities: [{ provider: "google", identity_data: { email: "Owner@GMAIL.com" } }] }, LIST)).toBe(true);
  });

  it("a listed email with a password account is not admin: sign-up confirms emails without a link here", () => {
    const password: AdminUserLike = { id: OTHER_ID, email: "owner@gmail.com", app_metadata: { provider: "email" }, identities: [{ provider: "email", identity_data: { email: "owner@gmail.com" } }] };
    expect(isAdminUser(password, LIST)).toBe(false);
  });

  it("someone who signed up first with the owner's address stays out after the owner's Google sign-in is linked", () => {
    const linked: AdminUserLike = {
      ...GOOGLE_OWNER,
      app_metadata: { provider: "email" },
      identities: [{ provider: "email", identity_data: { email: "owner@gmail.com" } }, ...(GOOGLE_OWNER.identities ?? [])],
    };
    expect(isAdminUser(linked, LIST)).toBe(false);
  });

  it("a Google account whose email was changed to the owner's address is not admin", () => {
    const changed: AdminUserLike = { ...GOOGLE_OWNER, identities: [{ provider: "google", identity_data: { email: "someone@gmail.com" } }] };
    expect(isAdminUser(changed, LIST)).toBe(false);
    // "Made with Google" alone is not enough either.
    expect(isAdminUser({ ...GOOGLE_OWNER, identities: [] }, LIST)).toBe(false);
    expect(isAdminUser({ ...GOOGLE_OWNER, identities: null }, LIST)).toBe(false);
  });

  it("a guest who linked Google for the listed address is admin, a guest account on its own never is", () => {
    const upgraded: AdminUserLike = { ...GOOGLE_OWNER, app_metadata: { provider: "anonymous" } };
    expect(isAdminUser(upgraded, LIST)).toBe(true);
    expect(isAdminUser({ ...GOOGLE_OWNER, is_anonymous: true }, LIST)).toBe(false);
  });

  it("an unlisted Google email, a missing user and a missing email are not admin", () => {
    const stranger: AdminUserLike = { ...GOOGLE_OWNER, email: "x@gmail.com", identities: [{ provider: "google", identity_data: { email: "x@gmail.com" } }] };
    expect(isAdminUser(stranger, LIST)).toBe(false);
    expect(isAdminUser(null, LIST)).toBe(false);
    expect(isAdminUser(undefined, LIST)).toBe(false);
    expect(isAdminUser({ ...GOOGLE_OWNER, email: null }, LIST)).toBe(false);
    expect(isAdminUser({ ...GOOGLE_OWNER, email: "" }, LIST)).toBe(false);
  });

  it("another provider with the listed email does not count as Google", () => {
    const github: AdminUserLike = { ...GOOGLE_OWNER, app_metadata: { provider: "github" }, identities: [{ provider: "github", identity_data: { email: "owner@gmail.com" } }] };
    expect(isAdminUser(github, LIST)).toBe(false);
  });
});

describe("devPreviewOn", () => {
  it("is on only on the dev server with ADMIN_DEV_PREVIEW=on", () => {
    expect(devPreviewOn({ nodeEnv: "development", flag: "on" })).toBe(true);
  });

  it("is never on in production, even with the flag", () => {
    expect(devPreviewOn({ nodeEnv: "production", flag: "on" })).toBe(false);
  });

  it("is off in tests, without the flag, or with any other value", () => {
    expect(devPreviewOn({ nodeEnv: "test", flag: "on" })).toBe(false);
    expect(devPreviewOn({ nodeEnv: undefined, flag: "on" })).toBe(false);
    for (const flag of [undefined, "", "ON", "true", "1", "yes"]) {
      expect(devPreviewOn({ nodeEnv: "development", flag })).toBe(false);
    }
  });
});

describe("isLoopbackHost", () => {
  it("accepts this computer by name or loopback address, with or without a port", () => {
    for (const host of ["localhost", "localhost:3300", "127.0.0.1", "127.0.0.1:3300", "[::1]", "[::1]:3000", "LOCALHOST:3300"]) {
      expect(isLoopbackHost(host)).toBe(true);
    }
  });

  it("refuses a network address, another name, a lookalike and a missing host", () => {
    for (const host of ["192.168.1.20:3000", "10.0.0.5", "[fe80::1]:3000", "ttprep.si", "localhost.evil.com", "127.0.0.1.nip.io:3000", "localhost:", "localhost:3000/x", "", null, undefined]) {
      expect(isLoopbackHost(host)).toBe(false);
    }
  });
});
