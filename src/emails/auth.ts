// Sign-in emails (spec F2) in the same brand frame as our own mail. Supabase Auth (GoTrue) sends them through the
// same SMTP account and fills in the Go template parts ({{ .ConfirmationURL }} and so on).
// `npx tsx scripts/email/build-auth-templates.ts` writes them to public/email/<name>.html; GoTrue reads them from
// <site>/email/<name>.html (GOTRUE_MAILER_TEMPLATES_*). src/emails/auth.test.ts checks the files match this code.
import { authEmailText as a } from "@/content/email";
import { renderHtml, type Block, type Layout } from "./layout";

export const AUTH_TEMPLATES = ["confirmation", "recovery", "magic_link", "email_change", "invite", "reauthentication"] as const;
export type AuthTemplate = (typeof AUTH_TEMPLATES)[number];

/** GoTrue's template values and the few Go actions we use. Go fills them in when it sends the email. */
export const GO = {
  url: "{{ .ConfirmationURL }}",
  token: "{{ .Token }}",
  tokenHash: "{{ .TokenHash }}",
  site: "{{ .SiteURL }}",
  email: "{{ .Email }}",
  newEmail: "{{ .NewEmail }}",
  ifEmail: "{{ if .Email }}",
  else: "{{ else }}",
  end: "{{ end }}",
} as const;

/**
 * The reset link opens our own page with the one-time token (src/app/reset-password/confirm/route.ts). GoTrue's
 * {{ .ConfirmationURL }} goes through /auth/callback, which works only in the browser that asked for the email.
 * Go does not URL-encode inside the template, so the route checks the token's characters itself.
 */
export const RECOVERY_URL = `${GO.site}/reset-password/confirm?token_hash=${GO.tokenHash}&type=recovery`;

/** Confirm links work the same way (src/app/auth/confirm/route.ts), so a student can open them on any device. */
export const confirmUrl = (type: "signup" | "email_change") => `${GO.site}/auth/confirm?token_hash=${GO.tokenHash}&type=${type}`;

/** The Go values each template must use, so a broken file never reaches a student. */
export const REQUIRED_VALUES: Record<AuthTemplate, string[]> = {
  confirmation: [GO.site, GO.tokenHash],
  recovery: [GO.site, GO.tokenHash],
  magic_link: [GO.url, GO.token],
  email_change: [GO.site, GO.tokenHash, GO.newEmail, GO.ifEmail, GO.end],
  invite: [GO.url],
  reauthentication: [GO.token],
};

function layout(subject: string, preheader: string, heading: string, blocks: Block[], notes: string[] = []): Layout {
  return { subject, preheader, heading, blocks, footer: { why: a.why, notes }, homeUrl: GO.site };
}

function build(name: AuthTemplate): Layout {
  switch (name) {
    case "confirmation":
      return layout(a.confirmation.subject, a.confirmation.preheader, a.confirmation.heading, [
        { type: "p", parts: [a.confirmation.body, " ", { strong: GO.email }] },
        { type: "button", label: a.confirmation.button, url: confirmUrl("signup") },
        { type: "p", parts: [a.linkNote], muted: true },
      ]);
    case "recovery":
      return layout(a.recovery.subject, a.recovery.preheader, a.recovery.heading, [
        { type: "p", parts: [a.recovery.body] },
        { type: "button", label: a.recovery.button, url: RECOVERY_URL },
        { type: "p", parts: [a.recovery.notYou], muted: true },
        { type: "p", parts: [a.linkNote], muted: true },
      ]);
    case "magic_link":
      return layout(a.magicLink.subject, a.magicLink.preheader, a.magicLink.heading, [
        { type: "p", parts: [a.magicLink.body, " ", { strong: GO.email }, "."] },
        { type: "button", label: a.magicLink.button, url: GO.url },
        { type: "p", parts: [a.magicLink.code] },
        { type: "code", code: GO.token },
        { type: "p", parts: [a.linkNote], muted: true },
      ]);
    case "email_change":
      // A demo or "Build my plan" visitor adds their first email through an email change, and then GoTrue's .Email
      // is empty: they get the "confirm your email" wording, not "from (nothing) to x".
      return layout(a.emailChange.subject, a.emailChange.preheader, `${GO.ifEmail}${a.emailChange.headingChange}${GO.else}${a.emailChange.headingNew}${GO.end}`, [
        {
          type: "p",
          parts: [
            GO.ifEmail, a.emailChange.bodyChange, " ", { strong: GO.email }, ` ${a.emailChange.to} `, { strong: GO.newEmail }, ".",
            GO.else, a.emailChange.bodyNew, " ", { strong: GO.newEmail }, ".", GO.end,
          ],
        },
        { type: "button", label: a.emailChange.button, url: confirmUrl("email_change") },
        { type: "p", parts: [a.linkNote], muted: true },
      ]);
    case "invite":
      return layout(a.invite.subject, a.invite.preheader, a.invite.heading, [
        { type: "p", parts: [a.invite.body] },
        { type: "button", label: a.invite.button, url: GO.url },
        { type: "p", parts: [a.linkNote], muted: true },
      ]);
    case "reauthentication":
      return layout(a.reauthentication.subject, a.reauthentication.preheader, a.reauthentication.heading, [
        { type: "p", parts: [a.reauthentication.body] },
        { type: "code", code: GO.token },
      ]);
  }
}

/** The HTML file for one GoTrue template, and its subject (for GOTRUE_MAILER_SUBJECTS_*). */
export function authTemplate(name: AuthTemplate): { subject: string; html: string } {
  const l = build(name);
  return { subject: l.subject, html: renderHtml(l) };
}
