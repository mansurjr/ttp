// Writes the Supabase Auth (GoTrue) email templates to public/email/<name>.html from src/emails/auth.ts.
// Run after changing the sign-in email text or the email frame:
//   npx tsx scripts/email/build-auth-templates.ts
// The app serves them at <site>/email/<name>.html; point GOTRUE_MAILER_TEMPLATES_* there (deploy/README.md).
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { AUTH_TEMPLATES, authTemplate } from "@/emails/auth";

const dir = resolve(process.cwd(), "public/email");
mkdirSync(dir, { recursive: true });
for (const name of AUTH_TEMPLATES) {
  const { subject, html } = authTemplate(name);
  writeFileSync(resolve(dir, `${name}.html`), html, "utf8");
  console.log(`public/email/${name}.html  (subject: ${subject})`);
}
