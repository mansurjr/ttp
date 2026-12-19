// The shared email frame: table layout with inline styles, so it looks the same in Gmail, Outlook and Apple Mail.
// 600 px wide at most, light background, brand blue button (spec 3.2). Every email has a plain-text part too.
// All text goes through esc(): a student's task title or first name is shown as text, never as HTML (spec 7.5).
import { EMAIL_COLORS as C, EMAIL_FONT } from "@/config/email";
import { emailText } from "@/content/email";

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

/** Inline text: plain, or bold. */
export type Inline = string | { strong: string };

export type Tone = "warn" | "info";

export interface Item {
  title: string;
  url?: string | null;
  lines: string[];
  badge?: { text: string; tone: Tone } | null;
}

export type Block =
  | { type: "p"; parts: Inline[]; muted?: boolean }
  | { type: "h2"; text: string }
  | { type: "button"; label: string; url: string }
  | { type: "code"; code: string }
  | { type: "items"; items: Item[] };

export interface Layout {
  subject: string;
  preheader: string;
  heading: string;
  blocks: Block[];
  footer: {
    why: string;
    /** Reminder mail only: the one-click unsubscribe page. */
    unsubscribeUrl?: string | null;
    /** Reminder mail only: the Account page with the email switches. */
    manageUrl?: string | null;
    /** true when EMAIL_REPLY_TO is set, so "Reply to this email" reaches a person. */
    replies?: boolean;
    notes?: string[];
  };
  /** Optional hosted PNG logo (EMAIL_LOGO_URL). Without it, the name is written in text, so no image is needed. */
  logoUrl?: string | null;
  homeUrl?: string | null;
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

const FONT = `font-family:${EMAIL_FONT};`;
const TONES: Record<Tone, { fg: string; bg: string }> = {
  warn: { fg: C.warn, bg: C.warnSoft },
  info: { fg: C.info, bg: C.infoSoft },
};

function inlineHtml(parts: Inline[]): string {
  return parts.map((p) => (typeof p === "string" ? esc(p) : `<strong style="color:${C.navy};">${esc(p.strong)}</strong>`)).join("");
}

function inlineText(parts: Inline[]): string {
  return parts.map((p) => (typeof p === "string" ? p : p.strong)).join("");
}

function link(url: string, label: string, style = ""): string {
  return `<a href="${esc(url)}" target="_blank" style="color:${C.blue};text-decoration:underline;${style}">${esc(label)}</a>`;
}

function button(label: string, url: string): string {
  return [
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px 0;border-collapse:separate;">`,
    `<tr><td align="center" bgcolor="${C.blue}" style="border-radius:999px;background-color:${C.blue};mso-padding-alt:14px 28px;">`,
    `<a href="${esc(url)}" target="_blank" style="display:inline-block;padding:14px 28px;${FONT}font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(label)}</a>`,
    `</td></tr></table>`,
    `<p style="margin:0 0 16px 0;${FONT}font-size:14px;line-height:22px;color:${C.muted};">${esc(emailText.buttonFallback)}<br>`,
    `<a href="${esc(url)}" target="_blank" style="color:${C.blue};word-break:break-all;">${esc(url)}</a></p>`,
  ].join("\n");
}

function itemsHtml(items: Item[]): string {
  const rows = items.map((item) => {
    const title = item.url
      ? link(item.url, item.title, `font-weight:600;color:${C.navy};text-decoration:none;`)
      : `<span style="font-weight:600;color:${C.navy};">${esc(item.title)}</span>`;
    const badge = item.badge
      ? `<br><span style="display:inline-block;margin-top:6px;padding:2px 10px;border-radius:999px;background-color:${TONES[item.badge.tone].bg};color:${TONES[item.badge.tone].fg};font-size:14px;line-height:20px;font-weight:600;">${esc(item.badge.text)}</span>`
      : "";
    const lines = item.lines.map((l) => `<br><span style="font-size:14px;line-height:22px;color:${C.muted};">${esc(l)}</span>`).join("");
    return `<tr><td style="padding:14px 0;border-top:1px solid ${C.line};${FONT}font-size:16px;line-height:24px;color:${C.ink};">${title}${badge}${lines}</td></tr>`;
  });
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;">\n${rows.join("\n")}\n</table>`;
}

function blockHtml(block: Block): string {
  switch (block.type) {
    case "p":
      return `<p style="margin:0 0 16px 0;${FONT}font-size:${block.muted ? "14px" : "16px"};line-height:${block.muted ? "22px" : "24px"};color:${block.muted ? C.muted : C.ink};">${inlineHtml(block.parts)}</p>`;
    case "h2":
      return `<h2 style="margin:24px 0 8px 0;${FONT}font-size:18px;line-height:26px;font-weight:700;color:${C.navy};">${esc(block.text)}</h2>`;
    case "button":
      return button(block.label, block.url);
    case "code":
      return `<p style="margin:0 0 20px 0;padding:16px;border-radius:12px;background-color:${C.page};font-family:'Courier New',Courier,monospace;font-size:28px;line-height:36px;letter-spacing:6px;font-weight:700;text-align:center;color:${C.navy};">${esc(block.code)}</p>`;
    case "items":
      return itemsHtml(block.items);
  }
}

function blockText(block: Block): string {
  switch (block.type) {
    case "p":
      return inlineText(block.parts);
    case "h2":
      return `${block.text}\n${"-".repeat(block.text.length)}`;
    case "button":
      return `${block.label}: ${block.url}`;
    case "code":
      return block.code;
    case "items":
      return block.items
        .map((i) => [`- ${i.title}`, ...(i.badge ? [`  ${i.badge.text}`] : []), ...i.lines.map((l) => `  ${l}`), ...(i.url ? [`  ${i.url}`] : [])].join("\n"))
        .join("\n");
  }
}

function brandHtml(layout: Layout): string {
  const name = layout.logoUrl
    ? `<img src="${esc(layout.logoUrl)}" width="168" alt="${esc(emailText.brand)}" style="display:block;width:168px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;">`
    : `<span style="${FONT}font-size:22px;line-height:28px;font-weight:700;color:${C.navy};">TopTierPrep <span style="color:${C.blue};">AI</span></span>`;
  return layout.homeUrl ? `<a href="${esc(layout.homeUrl)}" target="_blank" style="text-decoration:none;">${name}</a>` : name;
}

function footerHtml(f: Layout["footer"]): string {
  const lines = [esc(f.why), ...(f.notes ?? []).map(esc)];
  if (f.replies) lines.push(esc(emailText.footer.replies));
  const links = [
    ...(f.unsubscribeUrl ? [link(f.unsubscribeUrl, emailText.footer.unsubscribe, `color:${C.muted};`)] : []),
    ...(f.manageUrl ? [link(f.manageUrl, emailText.footer.manage, `color:${C.muted};`)] : []),
  ];
  if (links.length) lines.push(links.join(" &nbsp;|&nbsp; "));
  return lines.map((l) => `<p style="margin:0 0 8px 0;">${l}</p>`).join("\n");
}

/**
 * Outlook for Windows ignores max-width, so the 600 px card would fill the whole window. This table only Outlook reads
 * (a conditional comment) holds it at 600 px. Not in the sign-in templates: Go's html/template drops comments.
 */
const OUTLOOK_OPEN = `<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
`;
const OUTLOOK_CLOSE = `
<!--[if mso]></td></tr></table><![endif]-->`;

export function renderHtml(layout: Layout, options: { outlookWidth?: boolean } = {}): string {
  const [outlookOpen, outlookClose] = options.outlookWidth ? [OUTLOOK_OPEN, OUTLOOK_CLOSE] : ["", ""];
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<title>${esc(layout.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700&amp;display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;width:100%;background-color:${C.page};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.page};">${esc(layout.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background-color:${C.page};">
<tr><td align="center" style="padding:24px 12px;">
${outlookOpen}<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td style="padding:0 8px 16px 8px;">${brandHtml(layout)}</td></tr>
<tr><td bgcolor="${C.card}" style="background-color:${C.card};border:1px solid ${C.line};border-radius:16px;padding:32px 28px;${FONT}color:${C.ink};">
<h1 style="margin:0 0 16px 0;${FONT}font-size:24px;line-height:32px;font-weight:700;color:${C.navy};">${esc(layout.heading)}</h1>
${layout.blocks.map(blockHtml).join("\n")}
</td></tr>
<tr><td style="padding:20px 8px 0 8px;${FONT}font-size:14px;line-height:22px;color:${C.muted};">
${footerHtml(layout.footer)}
</td></tr>
</table>${outlookClose}
</td></tr>
</table>
</body>
</html>
`;
}

export function renderText(layout: Layout): string {
  const f = layout.footer;
  const footer = [
    f.why,
    ...(f.notes ?? []),
    ...(f.replies ? [emailText.footer.replies] : []),
    ...(f.unsubscribeUrl ? [`${emailText.footer.unsubscribe}: ${f.unsubscribeUrl}`] : []),
    ...(f.manageUrl ? [`${emailText.footer.manage}: ${f.manageUrl}`] : []),
  ];
  return [layout.heading, "", ...layout.blocks.map((b) => `${blockText(b)}\n`), "--", ...footer, ""].join("\n");
}

export function render(layout: Layout): EmailContent {
  return { subject: layout.subject, html: renderHtml(layout, { outlookWidth: true }), text: renderText(layout) };
}

/** An absolute link on our site. */
export function siteLink(siteUrl: string, path: string): string {
  return new URL(path, siteUrl).toString();
}
