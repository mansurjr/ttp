"use server";
// "Add" on a task the advisor suggested (spec F9 "Ask before changing"): nothing is saved before this click.
// Saved with the student's own session, so Row Level Security checks the owner again (spec 6.3, 7.5).
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getStudent, todayIso } from "@/services/student";

const NewTask = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(600),
  universityId: z.uuid().nullable(),
  dueDate: z.iso.date().nullable(),
});

export type AddTaskResult = { ok: true } | { ok: false };

export async function addSuggestedTask(input: unknown): Promise<AddTaskResult> {
  const parsed = NewTask.safeParse(input);
  if (!parsed.success) return { ok: false };
  const student = await getStudent();
  if (!student) return { ok: false };

  const { title, description, universityId, dueDate } = parsed.data;
  const db = await createClient();
  const { error } = await db.from("tasks").insert({
    profile_id: student.profileId,
    university_id: universityId,
    title,
    description: description || null,
    due_date: dueDate,
    // A day that has passed was dated today by code and is Urgent (spec F10).
    priority: dueDate != null && dueDate <= todayIso() ? "urgent" : "normal",
    created_by: "ai",
  });
  if (error) {
    console.error("[advisor] could not save a task:", error.code ?? "unknown");
    return { ok: false };
  }
  return { ok: true };
}
