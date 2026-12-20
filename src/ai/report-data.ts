// What the AI profile report gets (spec F8): the profile as the AI may see it, which fields are filled or empty,
// and results already computed by src/logic. Pure, so the app (src/services/report.ts) and the live check
// (scripts/ai/eval-report.ts) send exactly the same data.
import { isRequestedMatch, type RequirementRow, type UniversityCard } from "@/logic/evaluate";
import { fundingGroup } from "@/logic/opportunities";
import { filledFields, missingInformation } from "./profile";
import { PROFILE_FIELDS, type ProfileField } from "./schemas";
import type { AiProfile } from "./tool-context";
import { GROUP_MEANING } from "./tool-runs";

export interface ReportItem {
  record: { university: { name: string }; requirements?: RequirementRow[] };
  card: UniversityCard;
}

const ENGLISH_TYPES = new Set(["ielts", "toefl_ibt_2026", "toefl_ibt_legacy", "duolingo"]);

function englishRequirementSummary(profile: AiProfile, items: readonly ReportItem[]) {
  const unmet: { university: string; test: string; minimum: number | null; have: number | null }[] = [];
  const met: { university: string; test: string; minimum: number; have: number }[] = [];
  const toefl = profile.tests.toefl;
  const ielts = profile.tests.ielts;

  for (const { record, card } of items) {
    for (const blocker of card.blockers) {
      if (blocker.code === "english_below_minimum" || blocker.code === "english_missing") {
        unmet.push({
          university: record.university.name,
          test: typeof blocker.test === "string" ? blocker.test : "english",
          minimum: typeof blocker.target === "number" ? blocker.target : null,
          have: typeof blocker.have === "number" ? blocker.have : null,
        });
      }
    }
    const reqs = record.requirements ?? [];
    for (const r of reqs) {
      if (!ENGLISH_TYPES.has(r.type) || r.minimum == null) continue;
      const min = Number(r.minimum);
      if (r.type === "ielts" && ielts.status === "taken" && ielts.score != null && ielts.score >= min) {
        met.push({ university: record.university.name, test: "IELTS", minimum: min, have: ielts.score });
      }
      if (r.type === "toefl_ibt_2026" && toefl.status === "taken" && toefl.score != null && toefl.scale !== "0-120" && toefl.score >= min) {
        met.push({ university: record.university.name, test: "TOEFL iBT (1-6 scale)", minimum: min, have: toefl.score });
      }
      if (r.type === "toefl_ibt_legacy" && toefl.status === "taken" && toefl.score != null && toefl.scale === "0-120" && toefl.score >= min) {
        met.push({ university: record.university.name, test: "TOEFL iBT (0-120 scale)", minimum: min, have: toefl.score });
      }
    }
  }
  return {
    met_english_minimums: met,
    unmet_english_minimums: unmet,
    scale_notes: toefl.status === "taken" && toefl.scale !== "0-120"
      ? ["Student's TOEFL score uses the new 2026 TOEFL iBT 1-6 band scale (not the legacy 0-120 scale). A score of 4.5 or higher meets a 4.5 minimum."]
      : [],
  };
}

export function reportInput(profile: AiProfile, items: readonly ReportItem[]): {
  filled: ProfileField[];
  englishMeetsAllPublished: boolean;
  data: Record<string, unknown> & { missing_fields_labels: string[] };
} {
  const filled = filledFields(profile);
  const counts = { match: 0, alternative_major: 0, not_yet: 0, not_fit: 0, not_chosen: 0 };
  for (const { card } of items) {
    if (card.programMatch.isAlternative && card.list !== "not_fit") counts.alternative_major += 1;
    else counts[card.list] += 1;
  }
  const english = englishRequirementSummary(profile, items);
  return {
    filled,
    englishMeetsAllPublished: english.unmet_english_minimums.length === 0 && english.met_english_minimums.length > 0,
    data: {
      profile,
      filled_fields: filled,
      missing_fields: PROFILE_FIELDS.filter((f) => !filled.includes(f)),
      missing_fields_labels: missingInformation(profile),
      test_standings: english,
      // Words and scores only: the report must not write money amounts (spec 6.4 rule 3).
      results: {
        universities_by_list: counts,
        matches: items.filter((i) => isRequestedMatch(i.card)).map(({ record, card }) => ({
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
