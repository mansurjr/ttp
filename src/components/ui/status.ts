// The one status badge a university card keeps (declutter pass): the level (Ambitious / Target / More Accessible)
// while the university is still in play, or the list name when it is not. Color always comes with text (spec 3.2).
import { t } from "@/content/en";
import type { UniversityCard } from "@/logic/evaluate";

export type Tone = "ok" | "warn" | "bad" | "info" | "off";

type Level = UniversityCard["level"]["level"];
type List = UniversityCard["list"];

export const LEVEL_TONE: Record<Level, Tone> = { ambitious: "bad", target: "warn", more_accessible: "ok" };
const LIST_TONE: Record<"not_yet" | "not_fit", Tone> = { not_yet: "warn", not_fit: "off" };

/** Matches and "not in your countries" show the level; Not Yet and Not a Fit show the list name instead. */
export function statusFor(level: Level, list: List): { text: string; tone: Tone } {
  if (list === "not_yet" || list === "not_fit") return { text: t.lists[list], tone: LIST_TONE[list] };
  return { text: t.levels[level], tone: LEVEL_TONE[level] };
}
