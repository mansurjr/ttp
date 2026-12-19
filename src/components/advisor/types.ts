// What the advisor route sends to the chat (NDJSON lines, spec F9). Only data drawn by the app from the
// database, plus AI text that passed the server checks (spec 6.5). Types only: safe for the browser.
import type { Range } from "@/logic/funding";

export interface AdvisorCardView {
  id: string;
  slug: string;
  name: string;
  country: string;
  city: string | null;
  list: "match" | "not_yet" | "not_fit" | "not_chosen";
  level: "ambitious" | "target" | "more_accessible";
  lowData: boolean;
  matchScore: number;
  /** In US cents. null = costs not published: "Not confirmed", never $0. */
  gapToday: Range | null;
  costsComplete: boolean;
  tuitionWaived: boolean;
  nextDeadline: { date: string; daysLeft: number } | null;
}

export interface AdvisorTaskView {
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
  | { type: "answer"; answer: AdvisorAnswerView; conversationId?: string; title?: string }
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
