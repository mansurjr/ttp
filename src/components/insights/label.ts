// Short y-axis labels for the Insights bar charts. A long university name wraps on the axis and runs into the next
// bar, so the axis shows the short name in brackets ("HKUST") when the name is too long, else the first characters
// and "…". The tooltip and the screen-reader table keep the full name. Pure: text in, text out.

/** Longest axis label, in characters: fits the 150 px axis at 12 px. */
export const LABEL_MAX_CHARS = 22;

const cut = (text: string, max: number) => `${text.slice(0, max - 1).trimEnd()}…`;

export function shortLabel(label: string, max = LABEL_MAX_CHARS): string {
  const text = label.trim();
  if (text.length <= max) return text;
  const short = /\(([^()]+)\)\s*$/.exec(text)?.[1]?.trim();
  if (short) return short.length <= max ? short : cut(short, max);
  return cut(text, max);
}
