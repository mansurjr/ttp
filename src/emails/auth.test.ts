import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AUTH_TEMPLATES, GO, REQUIRED_VALUES, authTemplate } from "./auth";

const KNOWN = new Set<string>(Object.values(GO));

describe("Supabase Auth email templates", () => {
  for (const name of AUTH_TEMPLATES) {
    it(`${name}: public/email/${name}.html matches the code (run scripts/email/build-auth-templates.ts)`, () => {
      const file = readFileSync(resolve(process.cwd(), "public/email", `${name}.html`), "utf8");
      expect(file).toBe(authTemplate(name).html);
    });

    it(`${name}: uses the right Go values and nothing unknown`, () => {
      const { html, subject } = authTemplate(name);
      for (const value of REQUIRED_VALUES[name]) expect(html).toContain(value);
      // Every {{ }} is one we know, so GoTrue never fails to parse the file.
      for (const match of html.match(/\{\{[^}]*\}\}/g) ?? []) expect(KNOWN.has(match), match).toBe(true);
      expect(html.split("{{").length).toBe(html.split("}}").length);
      expect(html).not.toMatch(/<script|<!--/i);
      expect(subject).toMatch(/TopTierPrep AI/);
    });
  }

  it("the confirm button opens our own page with the one-time token, so it works on any device", () => {
    // src/app/auth/confirm/route.ts checks the token; GoTrue's own link needs the browser that signed up.
    const { html } = authTemplate("confirmation");
    expect(html).toContain(`href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=signup"`);
    expect(html).not.toContain(GO.url);
  });

  it("the email change button also opens our own page with the one-time token", () => {
    const { html } = authTemplate("email_change");
    expect(html).toContain(`href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email_change"`);
    expect(html).not.toContain(GO.url);
  });

  it("the reset link opens our own page with the one-time token, so it works on any device", () => {
    // src/app/reset-password/confirm/route.ts checks the token; GoTrue's own link needs the browser that asked.
    const { html } = authTemplate("recovery");
    expect(html).toContain(`href="{{ .SiteURL }}/reset-password/confirm?token_hash={{ .TokenHash }}&amp;type=recovery"`);
    expect(html).not.toContain(GO.url);
  });

  it("email change: a demo account that adds its first email is not told \"from  to\"", () => {
    const { html, subject } = authTemplate("email_change");
    // GoTrue leaves .Email empty for a demo account, so the change wording is used only when there is one.
    expect(html).toMatch(/\{\{ if \.Email \}\}[^{]*confirm the change from[\s\S]*\{\{ else \}\}[\s\S]*\{\{ end \}\}/);
    expect(html.match(/\{\{ if /g)?.length).toBe(html.match(/\{\{ end \}\}/g)?.length);
    expect(subject).not.toMatch(/new email/i);
  });
});
