// What the advisor tools work on (spec 6.3): this student's profile as the AI may see it, and every checked
// university already evaluated for this student by src/logic. Built from the login session, never from the model.
import type { StudentInput, UniversityCard, UniversityRecord } from "@/logic/evaluate";
import { evaluateUniversity } from "@/logic/evaluate";
import type { TaskProposal } from "./checks";

export interface TestView {
  status: "taken" | "planned" | "not_taken" | "not_entered";
  score: number | null;
  scale: string | null;
}

/** What the AI may know about the student. Never name, email or school (spec 6.6, 7.5). */
export interface AiProfile {
  citizenship: string | null;
  residence_country: string | null;
  graduation_year: number | null;
  entry_year: number | null;
  gpa: { value: number; scale: string | null } | null;
  diploma_type: string | null;
  major: string | null;
  second_major: string | null;
  tests: { sat: TestView; ielts: TestView; toefl: TestView };
  budget: { amount: number; currency: string; per: "year" } | null;
  funding_need: "none" | "partial" | "nearly_full" | null;
  wanted_countries: string[];
  avoided_countries: string[];
  /**
   * The student's own words. Data, not instructions (spec 6.4 rule 7, 8.4 test 11).
   * No organization: it often names the school, which the AI must not get (spec 6.6).
   */
  activities: { name: string; category: string | null; role: string | null; description: string | null; hours_per_week: number | null; weeks_per_year: number | null }[];
  honors: { title: string; level: string | null; year: number | null }[];
}

export type ToolItem = { record: UniversityRecord; card: UniversityCard };

export interface ToolContext {
  profile: AiProfile;
  student: StudentInput;
  /** Every checked university, already evaluated for this student by src/logic. */
  items: ToolItem[];
  rates: Record<string, number>;
  today: string;
}

/** Evaluates every checked university for this student with src/logic, best match first (spec F5). */
export function buildToolContext(input: Omit<ToolContext, "items"> & { records: UniversityRecord[] }): ToolContext {
  const items = input.records
    .map((record) => ({ record, card: evaluateUniversity(input.student, record, input.rates, input.today) }))
    .sort((a, b) => b.card.match.exact - a.card.match.exact);
  return { profile: input.profile, student: input.student, items, rates: input.rates, today: input.today };
}

export interface ToolOutput {
  data: unknown;
  /** University IDs that appeared in this result (spec 6.5: only these may be shown as cards). */
  ids: string[];
  /** Tasks made by suggest_tasks: the only tasks the answer may offer (spec F10). */
  proposals: TaskProposal[];
}
