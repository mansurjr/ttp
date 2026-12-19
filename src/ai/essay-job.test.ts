import { describe, expect, it } from "vitest";
import { jsonJobTurns, type JsonJobMessage } from "./essay-job";

const job = {
  system: "system",
  user: "user",
  reminder: "Reply again with only the JSON object.",
  accept: (content: string | null) => (content === "good" ? { fine: true } : null),
};

function calls(replies: (string | null)[]) {
  const seen: JsonJobMessage[][] = [];
  const call = async (messages: readonly JsonJobMessage[]) => {
    seen.push([...messages]);
    return replies.shift() ?? null;
  };
  return { call, seen };
}

describe("jsonJobTurns (spec 6.5: try once more)", () => {
  it("returns the first accepted reply after one call", async () => {
    const { call, seen } = calls(["good"]);
    expect(await jsonJobTurns(job, call)).toEqual({ ok: true, value: { fine: true } });
    expect(seen).toHaveLength(1);
  });

  it("asks once more with the last reply and the reminder", async () => {
    const { call, seen } = calls(["not json", "good"]);
    expect(await jsonJobTurns(job, call)).toEqual({ ok: true, value: { fine: true } });
    expect(seen[1].slice(2)).toEqual([
      { role: "assistant", content: "not json" },
      { role: "user", content: job.reminder },
    ]);
  });

  it("gives up after the second refused reply, and sends no empty assistant turn", async () => {
    const { call, seen } = calls([null, "still wrong"]);
    expect(await jsonJobTurns(job, call)).toEqual({ ok: false, reason: "format" });
    expect(seen).toHaveLength(2);
    expect(seen[1].map((m) => m.role)).toEqual(["system", "user", "user"]);
  });
});
