// Answer formats of the AI (spec 6.5): a strict JSON schema for the model, and the same shape in Zod
// for the server check. Pure: no AI calls here.
import { z } from "zod";

// ---- Advisor answer ----

export const MAX_FOLLOW_UPS = 3; // spec 6.5: "up to 3"
export const MAX_SUGGESTED_TASKS = 5;
/** The prompt asks for at most this many university cards in one answer. */
export const MAX_CARDS = 5;

const SuggestedTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(600),
  university_id: z.string().nullable(),
  due_date: z.string().nullable(),
});

export const AdvisorAnswerSchema = z.object({
  message: z.string().max(4000),
  university_ids: z.array(z.string()),
  warnings: z.array(z.string()),
  follow_up_questions: z.array(z.string()).transform((list) => list.slice(0, MAX_FOLLOW_UPS)),
  suggested_tasks: z.array(SuggestedTaskSchema).transform((list) => list.slice(0, MAX_SUGGESTED_TASKS)),
});

export const ADVISOR_ANSWER_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["message", "university_ids", "warnings", "follow_up_questions", "suggested_tasks"],
  properties: {
    message: { type: "string", description: "Short answer in simple English. No prices, money amounts, dates, percentages or links." },
    university_ids: { type: "array", items: { type: "string" }, description: "IDs of universities from tool results that the app should show as cards." },
    warnings: { type: "array", items: { type: "string" }, description: "Short warnings, for example about binding Early Decision." },
    follow_up_questions: { type: "array", items: { type: "string" }, description: "Up to 3 short questions the student may ask next." },
    suggested_tasks: {
      type: "array",
      description: "Tasks from suggest_tasks for the student to approve. Copy title, university_id and due_date from the tool.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "description", "university_id", "due_date"],
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          university_id: { type: ["string", "null"] },
          due_date: { type: ["string", "null"], description: "Copied from suggest_tasks, or null." },
        },
      },
    },
  },
} as const;

// ---- Profile report (spec F8) ----

/** Profile fields a report point can be based on (spec 6.5 `based_on`). Never name, email or school. */
export const PROFILE_FIELDS = [
  "citizenship", "residence_country", "graduation_year", "entry_year", "gpa", "diploma_type", "major",
  "second_major", "sat", "ielts", "toefl", "budget", "funding_need", "wanted_countries", "avoided_countries",
  "activities", "honors",
] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];

export const REPORT_NEXT_STEPS = 3; // spec 6.5: exactly 3

const ReportItemSchema = z.object({
  text: z.string().trim().min(1).max(600),
  based_on: z.string(),
  type: z.enum(["fact", "opinion"]),
});

export const ProfileReportSchema = z.object({
  summary: z.string().max(1200),
  strengths: z.array(ReportItemSchema),
  improvements: z.array(ReportItemSchema),
  money_note: z.string().max(1200),
  missing_information: z.array(z.string()),
  next_steps: z.array(z.string().trim().min(1).max(400)),
});

const reportItemJson = {
  type: "object",
  additionalProperties: false,
  required: ["text", "based_on", "type"],
  properties: {
    text: { type: "string" },
    based_on: { type: "string", enum: [...PROFILE_FIELDS], description: "The profile field this point is based on. Only fields the student filled in." },
    type: { type: "string", enum: ["fact", "opinion"], description: "fact = read directly from the profile. opinion = your judgment." },
  },
} as const;

export const PROFILE_REPORT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "strengths", "improvements", "money_note", "missing_information", "next_steps"],
  properties: {
    summary: { type: "string", description: "The profile in two short sentences." },
    strengths: { type: "array", items: reportItemJson },
    improvements: { type: "array", items: reportItemJson },
    money_note: { type: "string", description: "How much funding matters for this student, in words. No amounts." },
    missing_information: { type: "array", items: { type: "string" } },
    next_steps: { type: "array", items: { type: "string" }, description: "Exactly 3 short next steps." },
  },
} as const;
