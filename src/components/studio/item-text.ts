// The short words of one check item, for the status line under the editor that screen readers read when the caret
// reaches marked words (owner decision, 20 Dec 2026: checks drawn on the exact words).
import type { EssayAiResult } from "@/ai/essay-schemas";
import { instantCheckText, studioText, studioUi } from "@/content/studio";
import type { InstantCheck } from "@/logic/essay-checks";
import type { MarkTone } from "@/logic/studio-marks";

const p = studioUi.panel;

export interface ItemText {
  tone: MarkTone;
  text: string;
}

export function describeItem(item: string, instant: readonly InstantCheck[], result: EssayAiResult | null): ItemText | null {
  const index = /^i(\d+)$/.exec(item)?.[1];
  if (index != null) {
    const check = instant[Number(index)];
    if (!check) return null;
    return { tone: check.severity === "fix" ? "fix" : check.severity === "check" ? "check" : "style", text: instantCheckText(check) };
  }
  if (!result) return null;
  for (const s of result.scorer) {
    const point = s.points.find((x) => x.id === item);
    if (point) return { tone: "evidence", text: `${studioText.rubric[point.point].name}: ${studioText.levels[point.level]}. ${point.reason}` };
  }
  const c = result.coach;
  if (!c) return null;
  const comment = c.comments.find((x) => x.id === item);
  if (comment) return { tone: comment.kind === "strength" ? "strength" : "comment", text: `${p.commentKinds[comment.kind]}. ${comment.text}` };
  if (c.anyUniversity.some((x) => x.id === item)) return { tone: "comment", text: `${p.anyUniversityTitle}. ${studioText.anyUniversity}` };
  const fix = c.language.find((x) => x.id === item);
  if (fix) return { tone: "language", text: `${p.wrong}: ${fix.wrong}. ${p.right}: ${fix.right}. ${fix.rule}` };
  const fact = c.facts.find((x) => x.id === item);
  if (fact) return { tone: "fact", text: `${fact.kind === "profile" ? p.profile : p.cannotVerify}. ${fact.text}` };
  const topic = c.topics.find((x) => x.id === item);
  if (topic) return { tone: "evidence", text: `${topic.topic}: ${p.topicStatus[topic.status]}` };
  return null;
}
