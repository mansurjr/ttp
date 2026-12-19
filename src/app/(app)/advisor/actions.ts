"use server";
// Advisor thread and task actions (spec F9). Every call verifies ownership via session + RLS and enforces burst limits.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SavedMessage } from "@/components/advisor/types";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { deleteConversation, loadConversationMessages } from "@/services/advisor-history";
import { getStudent, todayIso } from "@/services/student";

const ConversationId = z.uuid();

export async function openConversation(conversationId: string): Promise<{ ok: true; messages: SavedMessage[] } | { ok: false }> {
  const parsed = ConversationId.safeParse(conversationId);
  if (!parsed.success) return { ok: false };
  const student = await getStudent();
  if (!student || !checkRateLimit("advisor-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { ok: false };
  }
  const messages = await loadConversationMessages(student.profileId, parsed.data);
  return messages ? { ok: true, messages } : { ok: false };
}

export async function removeConversation(conversationId: string): Promise<{ ok: boolean }> {
  const parsed = ConversationId.safeParse(conversationId);
  if (!parsed.success) return { ok: false };
  const student = await getStudent();
  if (!student || !checkRateLimit("advisor-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { ok: false };
  }
  return { ok: await deleteConversation(student.profileId, parsed.data) };
}

export async function addSuggestedTask(input: unknown): Promise<{ ok: true } | { ok: false }> {
  // Validate suggested task shape with Zod before touching the database.
  const parsed = z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(600),
    universityId: z.uuid().nullable(),
    dueDate: z.iso.date().nullable(),
  }).safeParse(input);
  if (!parsed.success) return { ok: false };

  const student = await getStudent();
  if (!student || !checkRateLimit("advisor-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { ok: false };
  }

  const { title, description, universityId, dueDate } = parsed.data;
  const db = await createClient();
  const { error } = await db.from("tasks").insert({
    profile_id: student.profileId,
    university_id: universityId,
    title,
    description: description || null,
    due_date: dueDate,
    priority: dueDate != null && dueDate <= todayIso() ? "urgent" : "normal",
    created_by: "ai",
  });
  if (error) {
    console.error("[advisor] could not save a task:", error.code ?? "unknown");
    return { ok: false };
  }
  revalidatePath("/dashboard");
  return { ok: true };
}
