import { describe, expect, it } from "vitest";
import type { DigestPlan, DueReminder, ReminderDeadline } from "@/logic/reminders";
import { weeklyDigestEmail } from "./digest";
import { esc, render } from "./layout";
import { deadlineReminderEmail } from "./reminder";

const SITE = "https://ttprep.si";
const UNSUB = "https://ttprep.si/unsubscribe?token=abc";

const deadline = (over: Partial<ReminderDeadline> = {}): ReminderDeadline => ({
  kind: "application", round: "regular", date: "2027-01-04", time: null, timezone: null, lastCycle: false, ...over,
});

const reminder = (over: Partial<DueReminder> = {}): DueReminder => ({
  slug: "mit", name: "Massachusetts Institute of Technology", list: "match", deadline: deadline(),
  daysLeft: 7, localClose: null, key: "reminder:u:mit:application:regular:2027-01-04:7", daysBefore: 7, ...over,
});

describe("esc", () => {
  it("escapes the five HTML characters", () => {
    expect(esc(`<b>"Tom" & 'Jerry'</b>`)).toBe("&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;");
  });
});

describe("deadline reminder email", () => {
  const email = deadlineReminderEmail({ firstName: "Aziza", reminders: [reminder()], siteUrl: SITE, unsubscribeUrl: UNSUB });

  it("has a subject, an HTML part and a plain-text part with the same facts", () => {
    expect(email.subject).toBe("Massachusetts Institute of Technology: deadline closes in 7 days");
    for (const part of [email.html, email.text]) {
      expect(part).toContain("Massachusetts Institute of Technology");
      expect(part).toContain("Application, Regular round: 4 January 2027");
      expect(part).toContain("Check the time on the official page.");
      expect(part).toContain("closes in 7 days");
    }
  });

  it("says why the student got it and has an unsubscribe link", () => {
    expect(email.html).toContain("you turned on deadline reminders");
    expect(email.html).toContain(`href="${UNSUB}"`);
    expect(email.text).toContain(`Stop reminder emails: ${UNSUB}`);
  });

  it("is a 600 px table layout with the brand button and font", () => {
    expect(email.html).toContain(`width="600"`);
    expect(email.html).toContain("max-width:600px");
    expect(email.html).toContain("background-color:#0f65df");
    expect(email.html).toContain("font-family:Figtree, Arial, Helvetica, sans-serif");
    expect(email.html).toContain(`href="${SITE}/dashboard"`);
    expect(email.html).not.toMatch(/<script/i);
  });

  it("stays 600 px wide in Outlook for Windows, which ignores max-width", () => {
    // An Outlook-only table around the card; other mail apps skip it as a comment.
    const open = email.html.indexOf(`<!--[if mso]><table role="presentation" width="600" align="center"`);
    const card = email.html.indexOf(`style="width:100%;max-width:600px;"`);
    const close = email.html.indexOf(`<!--[if mso]></td></tr></table><![endif]-->`);
    expect(open).toBeGreaterThan(-1);
    expect(open).toBeLessThan(card);
    expect(close).toBeGreaterThan(card);
  });

  it("shows the first name as text, never as HTML", () => {
    const evil = deadlineReminderEmail({ firstName: `<img src=x onerror=alert(1)>`, reminders: [reminder()], siteUrl: SITE, unsubscribeUrl: UNSUB });
    expect(evil.html).not.toContain("<img src=x");
    expect(evil.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });

  it("gives the published time and the Tashkent time when they differ", () => {
    const nyuad = reminder({
      slug: "nyuad", name: "NYU Abu Dhabi", daysLeft: 1,
      deadline: deadline({ date: "2027-01-05", time: "23:59:00", timezone: "America/New_York" }),
      localClose: { date: "2027-01-06", time: "09:59" },
    });
    const e = deadlineReminderEmail({ firstName: null, reminders: [nyuad, reminder()], siteUrl: SITE, unsubscribeUrl: UNSUB });
    expect(e.subject).toBe("2 deadlines are coming up");
    expect(e.text).toContain("Hi,");
    expect(e.text).toContain("5 January 2027, 23:59 New York time");
    expect(e.text).toContain("That is 09:59 on 6 January 2027 in Tashkent.");
    expect(e.text).toContain("closes tomorrow");
  });
});

describe("weekly digest email", () => {
  const digest: DigestPlan = {
    key: "digest:u:2026-12-21",
    deadlines: [
      { slug: "mit", name: "MIT", list: "match", deadline: deadline(), daysLeft: 14, localClose: null },
      { slug: "nyuad", name: "NYU Abu Dhabi", list: "not_chosen", deadline: deadline({ date: "2027-01-05", lastCycle: true }), daysLeft: 15, localClose: null },
    ],
    tasks: [
      { title: "Ask <teachers> for letters", dueDate: "2026-12-20", daysLeft: -1 },
      { title: "Finish essay draft", dueDate: "2026-12-27", daysLeft: 6 },
    ],
    counts: { match: 2, not_yet: 1, not_chosen: 1 },
  };

  it("lists deadlines, tasks and the lists, with a last-cycle date labelled and not counted down", () => {
    const e = weeklyDigestEmail({ firstName: "Aziza", digest, reminders: [], siteUrl: SITE, unsubscribeUrl: UNSUB });
    expect(e.subject).toBe("Your week: 2 deadlines and 2 tasks");
    expect(e.text).toContain("closes in 14 days");
    expect(e.text).toContain("Last cycle date. This year's date is not confirmed yet.");
    expect(e.text).not.toContain("closes in 15 days");
    expect(e.text).toContain("1 day late");
    expect(e.text).toContain("Due 27 December 2026");
    expect(e.text).toContain("Your lists: 2 Matches, 1 Not Yet, 1 Also worth a look.");
    expect(e.html).toContain("Ask &lt;teachers&gt; for letters");
    expect(e.html).toContain("you turned on the weekly plan email");
    expect(e.html).toContain(`href="${UNSUB}"`);
  });

  it("puts reminders due today under Closing soon and does not list them twice", () => {
    const due = reminder({ name: "MIT", daysLeft: 14, daysBefore: 14 });
    const e = weeklyDigestEmail({ firstName: null, digest, reminders: [due], siteUrl: SITE, unsubscribeUrl: UNSUB });
    expect(e.text).toContain("Closing soon");
    expect(e.text.match(/closes in 14 days/g)).toHaveLength(1);
  });
});

describe("render", () => {
  it("leaves out the reply line when no reply address is set", () => {
    const base = { subject: "s", preheader: "p", heading: "h", blocks: [] };
    expect(render({ ...base, footer: { why: "w" } }).text).not.toContain("Reply to this email");
    expect(render({ ...base, footer: { why: "w", replies: true } }).text).toContain("Reply to this email");
  });
});
