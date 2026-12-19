// The short weekly plan email (spec 10.2, F22): deadlines, tasks for the week and the size of each list.
import { emailText } from "@/content/email";
import { date } from "@/lib/format";
import type { DigestPlan, DueReminder, UpcomingDeadline } from "@/logic/reminders";
import { deadlineItem } from "./deadline";
import { render, siteLink, type Block, type EmailContent } from "./layout";

export interface DigestEmailData {
  firstName: string | null;
  digest: DigestPlan;
  /** Reminders due today ride along on digest day, so the student gets one email. */
  reminders: DueReminder[];
  siteUrl: string;
  unsubscribeUrl: string;
  logoUrl?: string | null;
  replies?: boolean;
}

const g = emailText.digest;
const id = (x: UpcomingDeadline) => `${x.slug}:${x.deadline.kind}:${x.deadline.round}:${x.deadline.date}`;

export function weeklyDigestEmail(data: DigestEmailData): EmailContent {
  const soon = new Set(data.reminders.map(id));
  const next = data.digest.deadlines.filter((x) => !soon.has(id(x)));
  const tasks = data.digest.tasks;
  const blocks: Block[] = [{ type: "p", parts: [emailText.greeting(data.firstName)] }];

  if (data.reminders.length) {
    blocks.push({ type: "h2", text: g.closingSoon }, { type: "items", items: data.reminders.map((x) => deadlineItem(x, data.siteUrl)) });
  }
  if (next.length) {
    blocks.push({ type: "h2", text: g.deadlines }, { type: "items", items: next.map((x) => deadlineItem(x, data.siteUrl)) });
  } else if (!data.reminders.length) {
    blocks.push({ type: "h2", text: g.deadlines }, { type: "p", parts: [g.noDeadlines] });
  }
  if (tasks.length) {
    blocks.push({ type: "h2", text: g.tasks }, {
      type: "items",
      // The task title can be the student's own text: the layout escapes it (spec 7.5).
      items: tasks.map((t) => ({
        title: t.title,
        lines: [g.dueOn(date(t.dueDate))],
        badge: t.daysLeft < 0 ? { text: g.late(-t.daysLeft), tone: "warn" as const } : null,
      })),
    });
  }
  const c = data.digest.counts;
  blocks.push(
    { type: "p", parts: [g.lists(c.match, c.not_yet, c.not_chosen)], muted: true },
    { type: "button", label: g.cta, url: siteLink(data.siteUrl, "/dashboard") },
    { type: "p", parts: [emailText.footer.noPromise], muted: true },
  );

  return render({
    subject: g.subject(data.reminders.length + next.length, tasks.length),
    preheader: g.preheader,
    heading: g.heading,
    blocks,
    footer: { why: emailText.footer.digest, unsubscribeUrl: data.unsubscribeUrl, manageUrl: siteLink(data.siteUrl, "/account"), replies: data.replies },
    logoUrl: data.logoUrl,
    homeUrl: data.siteUrl,
  });
}
