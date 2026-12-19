// What the profile page shows (spec F8). Types only: safe for the browser.

export interface ReportPoint {
  text: string;
  /** The profile field the point is based on (spec 6.5). Checked by the server against filled fields. */
  based_on: string;
  type: "fact" | "opinion";
}

export interface ReportView {
  summary: string;
  strengths: ReportPoint[];
  improvements: ReportPoint[];
  money_note: string;
  missing_information: string[];
  next_steps: string[];
}

export type ReportState =
  /** saved = same profile as last time, no AI call; new = built now; example = the demo's saved example (spec 6.7). */
  | { status: "ready"; report: ReportView; origin: "saved" | "new" | "example" }
  | { status: "busy" | "limit" | "no_student" };
