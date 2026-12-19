import { describe, expect, it } from "vitest";
import { readEvents } from "./stream";
import type { AdvisorEvent } from "./types";

/** A response whose body arrives in the given pieces, like a real stream. */
function response(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
  return new Response(body);
}

async function collect(res: Response): Promise<AdvisorEvent[]> {
  const events: AdvisorEvent[] = [];
  for await (const event of readEvents(res)) events.push(event);
  return events;
}

describe("readEvents (advisor NDJSON stream)", () => {
  it("reads lines split across chunks and skips broken or unknown lines", async () => {
    const events = await collect(response([
      '{"type":"step","text":"Reading your pro',
      'file"}\nnot json\n{"type":"other"}\n',
      '{"type":"error","message":"busy","example":null}',
    ]));
    expect(events).toEqual([
      { type: "step", text: "Reading your profile" },
      { type: "error", message: "busy", example: null },
    ]);
  });
});
