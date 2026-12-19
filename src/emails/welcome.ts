// The welcome email (spec F2): sent once, right after a person gets a real account (src/services/welcome.ts).
import { emailText } from "@/content/email";
import { render, siteLink, type EmailContent } from "./layout";

export interface WelcomeEmailData {
  firstName: string | null;
  siteUrl: string;
  logoUrl?: string | null;
  replies?: boolean;
}

const w = emailText.welcome;

export function welcomeEmail(data: WelcomeEmailData): EmailContent {
  return render({
    subject: w.subject,
    preheader: w.preheader,
    heading: w.heading,
    blocks: [
      { type: "p", parts: [emailText.greeting(data.firstName)] },
      { type: "p", parts: [w.intro] },
      { type: "items", items: w.steps.map((step) => ({ title: step.title, lines: [step.line] })) },
      { type: "button", label: w.cta, url: siteLink(data.siteUrl, "/dashboard") },
      { type: "p", parts: [w.note], muted: true },
    ],
    footer: { why: emailText.footer.welcome, manageUrl: siteLink(data.siteUrl, "/account"), replies: data.replies },
    logoUrl: data.logoUrl,
    homeUrl: data.siteUrl,
  });
}
