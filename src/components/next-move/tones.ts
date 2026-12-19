// Color carries meaning and always comes with text (spec 3.2).
import type { FundingGroup } from "@/logic/opportunities";

export const GROUP_TONE: Record<FundingGroup, "ok" | "warn" | "bad" | "off"> = { 1: "ok", 2: "warn", 3: "bad", 4: "off" };
