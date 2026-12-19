// What the AI profile report gets (spec F8): the profile as the AI may see it, which fields are filled or empty,
// and results already computed by src/logic. Pure, so the app (src/services/report.ts) and the live check
// (scripts/ai/eval-report.ts) send exactly the same data.
import type { UniversityCard } from "@/logic/evaluate";
import { fundingGroup } from "@/logic/opportunities";
import { filledFields, missingInformation } from "./profile";
import { PROFILE_FIELDS, type ProfileField } from "./schemas";
import type { AiProfile } from "./tool-context";
import { GROUP_MEANING } from "./tool-runs";

export interface ReportItem {
  record: { university: { name: string } };
  card: UniversityCard;
}

export function reportInput(profile: AiProfile, items: readonly ReportItem[]): { filled: ProfileField[]; data: Record<string, unknown> & { missing_fields_labels: string[] } } {
  const filled = filledFields(profile);
  const counts = { match: 0, not_yet: 0, not_fit: 0, not_chosen: 0 };
  for (const { card } of items) counts[card.list] += 1;
  return {
    filled,
    data: {
      profile,
      filled_fields: filled,
      missing_fields: PROFILE_FIELDS.filter((f) => !filled.includes(f)),
      missing_fields_labels: missingInformation(profile),
      // Words and scores only: the report must not write money amounts (spec 6.4 rule 3).
      results: {
        universities_by_list: counts,
        matches: items.filter((i) => i.card.list === "match").map(({ record, card }) => ({
          name: record.university.name,
          level: card.level.level,
          match_score_fit_not_chance: card.match.shown,
          money_score: card.money.score,
          funding: GROUP_MEANING[fundingGroup(card)],
        })),
      },
    },
  };
}
