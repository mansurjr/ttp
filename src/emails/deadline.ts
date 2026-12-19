// One deadline as an email row: university, kind and round, the official date and time, and the days left.
// Without a published time we say "check the time on the official page" (spec 4.5). A last-cycle date is
// labelled and never counted down as this year's date (spec F4).
import { EMAIL_TIME_ZONE } from "@/config/email";
import { closesIn, emailText } from "@/content/email";
import { homeText } from "@/content/home";
import { date, deadlineTime } from "@/lib/format";
import type { UpcomingDeadline } from "@/logic/reminders";
import { siteLink, type Item } from "./layout";

const d = emailText.deadline;
/** Days left at or under this get the amber "needs attention" badge (spec 3.2). */
const URGENT_DAYS = 7;

export function roundLabel(round: string): string {
  return homeText.rounds[round] ?? round.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function whenLine(item: UpcomingDeadline): string {
  const kind = d.kinds[item.deadline.kind] ?? roundLabel(item.deadline.kind);
  const time = item.deadline.time ? `, ${deadlineTime(item.deadline.time, item.deadline.timezone)}` : "";
  return `${kind}, ${roundLabel(item.deadline.round)}: ${date(item.deadline.date)}${time}`;
}

function timeLine(item: UpcomingDeadline): string | null {
  if (!item.deadline.time) return d.checkTime;
  // Only worth saying when the published zone is not Tashkent itself.
  if (item.localClose && item.deadline.timezone !== EMAIL_TIME_ZONE) return d.localTime(date(item.localClose.date), item.localClose.time);
  return null;
}

export function deadlineItem(item: UpcomingDeadline, siteUrl: string): Item {
  const url = siteLink(siteUrl, `/universities/${encodeURIComponent(item.slug)}`);
  if (item.deadline.lastCycle) {
    return { title: item.name, url, badge: { text: d.lastCycle, tone: "info" }, lines: [whenLine(item)] };
  }
  const time = timeLine(item);
  return {
    title: item.name,
    url,
    badge: { text: closesIn(item.daysLeft), tone: item.daysLeft <= URGENT_DAYS ? "warn" : "info" },
    lines: [whenLine(item), ...(time ? [time] : [])],
  };
}
