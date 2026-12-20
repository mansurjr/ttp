"use server";
// Advisor thread and task actions (spec F9). Every call verifies ownership via session + RLS and enforces burst limits.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { taskProposalKey } from "@/ai/task-dates";
import type { SavedMessage } from "@/components/advisor/types";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { deleteConversation, loadConversationMessages, recordTaskDecision } from "@/services/advisor-history";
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

export async function addSuggestedTask(input: unknown): Promise<{ ok: true; alreadyExists?: boolean } | { ok: false }> {
  // Validate suggested task shape with Zod before touching the database.
  const parsed = z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(600),
    universityId: z.uuid().nullable(),
    dueDate: z.iso.date().nullable(),
    proposalKey: z.string().trim().min(1).max(200).optional(),
    conversationId: z.uuid().nullable().optional(),
    messageId: z.uuid().nullable().optional(),
  }).safeParse(input);
  if (!parsed.success) return { ok: false };

  const student = await getStudent();
  if (!student || !checkRateLimit("advisor-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { ok: false };
  }

  const { title, description, universityId, dueDate, conversationId, messageId } = parsed.data;
  const key = parsed.data.proposalKey || taskProposalKey(universityId, title);
  const db = await createClient();

  // Check for an existing identical task (by proposal_key or legacy university_id + title) so saves are idempotent.
  const { data: existingRows } = await db
    .from("tasks")
    .select("id, proposal_key, university_id, title")
    .eq("profile_id", student.profileId)
    .returns<{ id: string; proposal_key: string | null; university_id: string | null; title: string }[]>();

  const alreadyExists = (existingRows ?? []).some(
    (row) => row.proposal_key === key || taskProposalKey(row.university_id, row.title) === key,
  );

  if (!alreadyExists) {
    const { error } = await db.from("tasks").insert({
      profile_id: student.profileId,
      university_id: universityId,
      title,
      description: description || null,
      due_date: dueDate,
      priority: dueDate != null && dueDate <= todayIso(student.timeZone) ? "urgent" : "normal",
      created_by: "ai",
      proposal_key: key,
    });
    // 23505 = concurrent duplicate click caught by the unique partial index: treat as idempotent success.
    if (error && error.code !== "23505") {
      console.error("[advisor] could not save a task:", error.code ?? "unknown");
      return { ok: false };
    }
  }

  if (conversationId && messageId) {
    await recordTaskDecision({
      profileId: student.profileId,
      conversationId,
      messageId,
      proposalKey: key,
      decision: "added",
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/roadmap");
  return { ok: true, alreadyExists };
}

export async function dismissSuggestedTask(input: unknown): Promise<{ ok: boolean }> {
  const parsed = z.object({
    conversationId: z.uuid(),
    messageId: z.uuid(),
    proposalKey: z.string().trim().min(1).max(200),
  }).safeParse(input);
  if (!parsed.success) return { ok: false };

  const student = await getStudent();
  if (!student || !checkRateLimit("advisor-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { ok: false };
  }

  const ok = await recordTaskDecision({
    profileId: student.profileId,
    conversationId: parsed.data.conversationId,
    messageId: parsed.data.messageId,
    proposalKey: parsed.data.proposalKey,
    decision: "dismissed",
  });
  return { ok };
}
