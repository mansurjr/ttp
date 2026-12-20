// The lines of the Application Check (spec 2.6 Part 4): Ready, Fix or Check yourself, the message, and a link to the
// place to fix it. The status is an icon and a word, never color alone (spec 3.2). Student and AI words are plain
// text, never HTML (spec 7.5). Text is 14 px or more, links are 44 px tall, and long words wrap at 360 px.
import Link from "next/link";
import type { IconSvgElement } from "@hugeicons/react";
import { Icon, icons } from "@/components/ui/icons";
import { applicationCheckText as a, checkLineText, linkText } from "@/content/application-check";
import type { CheckLine, LineStatus } from "@/logic/application-check";
import { lineHref } from "./application-check-hrefs";

export const STATUS_LOOK: Record<LineStatus, { icon: IconSvgElement; text: string; tag: string }> = {
  fix: { icon: icons.warning, text: "text-bad", tag: "bg-bad-soft text-bad" },
  check: { icon: icons.unknown, text: "text-warn", tag: "bg-warn-soft text-warn" },
  ready: { icon: icons.verified, text: "text-ok", tag: "bg-ok-soft text-ok" },
};

export function StatusTag({ status }: { status: LineStatus }) {
  const look = STATUS_LOOK[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${look.tag}`}>
      <Icon icon={look.icon} size={16} />
      {a.statuses[status]}
    </span>
  );
}

export function CheckLines({ lines, universitySlug }: { lines: readonly CheckLine[]; universitySlug: string }) {
  return (
    <ul className="divide-y divide-line">
      {lines.map((line) => {
        const href = line.link ? lineHref(line.link, universitySlug) : null;
        const label = line.link ? linkText(line.link) : null;
        return (
          <li key={line.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:gap-4">
            <span className="shrink-0 sm:w-40">
              <StatusTag status={line.status} />
            </span>
            <p className="min-w-0 flex-1 text-base leading-relaxed text-ink [overflow-wrap:anywhere]">{checkLineText(line)}</p>
            {href && label ? (
              <Link href={href} className="inline-flex min-h-11 shrink-0 items-center gap-1 self-start text-sm font-medium text-blue hover:underline sm:-my-2.5">
                {label}
                <Icon icon={icons.next} size={14} />
              </Link>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
