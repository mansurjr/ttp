// The deadline reminder email (spec 10.2): sent 30, 14, 7, 3 and 1 days before an open deadline.
import { emailText } from "@/content/email";
import type { DueReminder } from "@/logic/reminders";
import { deadlineItem } from "./deadline";
import { render, siteLink, type EmailContent } from "./layout";

export interface ReminderEmailData {
  firstName: string | null;
  reminders: DueReminder[];
  siteUrl: string;
  unsubscribeUrl: string;
  logoUrl?: string | null;
  replies?: boolean;
}

const r = emailText.reminder;

export function deadlineReminderEmail(data: ReminderEmailData): EmailContent {
  const first = data.reminders[0];
  const subject = data.reminders.length === 1 && first ? r.subjectOne(first.name, first.daysLeft) : r.subjectMany(data.reminders.length);
  return render({
    subject,
    preheader: r.preheader,
    heading: r.heading(data.reminders.length),
    blocks: [
      { type: "p", parts: [emailText.greeting(data.firstName)] },
      { type: "p", parts: [r.intro] },
      { type: "items", items: data.reminders.map((item) => deadlineItem(item, data.siteUrl)) },
      { type: "button", label: r.cta, url: siteLink(data.siteUrl, "/dashboard") },
      { type: "p", parts: [emailText.footer.noPromise], muted: true },
    ],
    footer: { why: emailText.footer.reminders, unsubscribeUrl: data.unsubscribeUrl, manageUrl: siteLink(data.siteUrl, "/account"), replies: data.replies },
    logoUrl: data.logoUrl,
    homeUrl: data.siteUrl,
  });
}
