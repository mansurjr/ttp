import { describe, expect, it } from "vitest";
import { welcomeEmail } from "./welcome";

const SITE = "https://ttprep.si";

describe("welcome email", () => {
  const email = welcomeEmail({ firstName: "Aziza", siteUrl: SITE });

  it("has the welcome subject and greets the student by name", () => {
    expect(email.subject).toBe("Welcome to TopTierPrep AI");
    expect(email.html).toContain("<title>Welcome to TopTierPrep AI</title>");
    for (const part of [email.html, email.text]) {
      expect(part).toContain("Hi Aziza,");
      expect(part).toContain("Build your plan");
      expect(part).toContain("See your matches and the real cost");
      expect(part).toContain("Ask the advisor");
    }
  });

  it("has one button, to the plan on our site", () => {
    expect(email.html).toContain(`href="${SITE}/dashboard"`);
    expect(email.html.match(/border-radius:999px;background-color:#0f65df/g)).toHaveLength(1);
    expect(email.text).toContain(`Open my plan: ${SITE}/dashboard`);
  });

  it("has the usual footer and no unsubscribe link (it is sent once)", () => {
    expect(email.text).toContain("You get this email once, because you created an account on TopTierPrep AI.");
    expect(email.html).toContain(`href="${SITE}/account"`);
    expect(email.html).not.toContain("/unsubscribe");
  });

  it("works without a first name", () => {
    const plain = welcomeEmail({ firstName: null, siteUrl: SITE });
    expect(plain.text).toContain("Hi,\n");
    expect(plain.html).not.toContain("Hi null");
  });

  it("shows a first name as text, never as HTML", () => {
    const tricky = welcomeEmail({ firstName: `<img src=x onerror="alert(1)">`, siteUrl: SITE });
    expect(tricky.html).not.toContain("<img src=x");
    expect(tricky.html).toContain("Hi &lt;img src=x onerror=&quot;alert(1)&quot;&gt;,");
  });

  it("has no unknown template parts and promises nothing", () => {
    for (const part of [email.html, email.text]) {
      expect(part).not.toMatch(/\{\{|\}\}|undefined|null|\[object Object\]|NaN/);
      expect(part).not.toMatch(/guarantee|you will get in|admission chance|you will be admitted/i);
    }
    expect(email.html).not.toMatch(/<script/i);
  });
});
