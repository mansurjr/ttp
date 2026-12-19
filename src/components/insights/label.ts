// Short y-axis labels for the Insights and admin bar charts. A long university name wraps on the axis and runs into
// the next bar, so the axis shows the short name in brackets ("HKUST") when the name is too long, else the first
// characters and "…". The tooltip and the screen-reader table keep the full name. Pure: text in, text out.

/** Longest axis label, in characters: fits the 150 px axis at 12 px. */
export const LABEL_MAX_CHARS = 22;

const cut = (text: string, max: number) => `${text.slice(0, max - 1).trimEnd()}…`;
const bracketName = (text: string) => /\(([^()]+)\)\s*$/.exec(text)?.[1]?.trim();

export function shortLabel(label: string, max = LABEL_MAX_CHARS): string {
  const text = label.trim();
  if (text.length <= max) return text;
  const short = bracketName(text);
  if (short) return short.length <= max ? short : cut(short, max);
  return cut(text, max);
}

/**
 * Like shortLabel, but cuts out the middle and keeps the end (the last whole words that fit `tail` characters, else
 * the last characters), so two names that start the same stay apart on the axis: "Abilene C…University" and
 * "Abilene Chris…Online". The admin charts list many such names.
 */
export function middleLabel(label: string, max = LABEL_MAX_CHARS, tail = 10): string {
  const text = label.trim();
  if (text.length <= max) return text;
  const name = bracketName(text) || text;
  if (name.length <= max) return name;
  // At most about half: the start still says which name it is.
  const room = Math.min(tail, Math.ceil((max - 1) / 2));
  const words = name.split(/\s+/);
  let end = "";
  for (let i = words.length - 1; i > 0; i--) {
    const longer = end ? `${words[i]} ${end}` : words[i];
    if (longer.length > room) break;
    end = longer;
  }
  if (!end) end = name.slice(-room).trimStart();
  return `${name.slice(0, max - 1 - end.length).trimEnd()}…${end}`;
}
