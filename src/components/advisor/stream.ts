// Reads the advisor's NDJSON answer line by line (spec F9), so each step shows as soon as the server sends it.
import type { AdvisorEvent } from "./types";

function toEvent(line: string): AdvisorEvent | null {
  try {
    const value: unknown = JSON.parse(line);
    if (value && typeof value === "object" && "type" in value) {
      const type = (value as { type: unknown }).type;
      if (type === "step" || type === "answer" || type === "error") return value as AdvisorEvent;
    }
  } catch {
    // A broken line is skipped; the chat shows the busy message if no answer arrives.
  }
  return null;
}

export async function* readEvents(response: Response): AsyncGenerator<AdvisorEvent> {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let end = buffer.indexOf("\n");
    while (end >= 0) {
      const event = toEvent(buffer.slice(0, end).trim());
      buffer = buffer.slice(end + 1);
      if (event) yield event;
      end = buffer.indexOf("\n");
    }
  }
  const last = buffer.trim() ? toEvent(buffer.trim()) : null;
  if (last) yield last;
}
