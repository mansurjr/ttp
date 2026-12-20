// What the advisor route sends to the chat (NDJSON lines, spec F9). Only data drawn by the app from the
// database, plus AI text that passed the server checks (spec 6.5). Types only: safe for the browser.
import type { GapIfFunded } from "@/logic/evaluate";
import type { Range } from "@/logic/funding";

export interface AdvisorDeadlineView {
  date: string;
  daysLeft: number;
  round?: string;
  yearConfirmed?: boolean;
  time?: string | null;
  timezone?: string | null;
}

export interface AdvisorSourceView {
  label: string;
  url: string;
  academicYear: string | null;
  checkedOn: string;
  status: string;
}

export interface AdvisorCardView {
  id: string;
  slug: string;
  name: string;
  logo?: string | null;
  country: string;
  city: string | null;
  list: "match" | "not_yet" | "not_fit" | "not_chosen";
  level: "ambitious" | "target" | "more_accessible";
  lowData: boolean;
  matchScore: number;
  /** Full yearly cost in US cents, or null when costs are not published. */
  yearlyCost?: Range | null;
  /** In US cents. null = costs not published: "Not confirmed", never $0. */
  gapToday: Range | null;
  /** Gap with best eligible funding (never awarded yet). */
  gapIfFunded?: GapIfFunded;
  costsComplete: boolean;
  tuitionWaived: boolean;
  nextDeadline: AdvisorDeadlineView | null;
  /** Next open financial aid deadline for the student's entry year, when published. */
  aidDeadline?: AdvisorDeadlineView | null;
  /** Official source links backing this card's facts (costs, deadlines, requirements, funding). */
  sources?: AdvisorSourceView[];
  /** Present when this university does not offer a confirmed bachelor's program in the student's chosen major. */
  alternativeMajor?: { requested: string | null; shown: string | null } | null;
}

export interface AdvisorTaskView {
  /** Stable deterministic key for idempotent saves and persisted Add / No thanks state. */
  proposalKey?: string;
  decision?: "open" | "added" | "dismissed";
  title: string;
  description: string;
  universityId: string | null;
  universityName: string | null;
  /** Counted back from the real deadline by code (spec F10). */
  dueDate: string | null;
  urgent: boolean;
}

export interface AdvisorAnswerView {
  /** null = the AI text did not pass the checks: show only the cards (spec 6.5). */
  message: string | null;
  warnings: string[];
  followUps: string[];
  tasks: AdvisorTaskView[];
  cards: AdvisorCardView[];
  /** A hand-written answer for the demo student, shown only when the AI is down (spec 6.7). */
  savedExample: boolean;
}

export type AdvisorEvent =
  | { type: "step"; text: string }
  | { type: "answer"; answer: AdvisorAnswerView; conversationId?: string; messageId?: string; title?: string }
  | { type: "error"; message: string; example: AdvisorAnswerView | null };

export interface ConversationSummary {
  id: string;
  title: string;
  createdAt: string;
}

export interface SavedMessage {
  id: string;
  role: "user" | "assistant";
  text?: string;
  steps?: string[];
  answer?: AdvisorAnswerView;
}

export interface ChatTurnInput {
  role: "user" | "assistant";
  content: string;
}
