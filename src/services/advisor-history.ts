// Persistent AI advisor chat history using the existing conversations + messages tables (RLS: own rows only).
// Server-only: every query runs through the authenticated student's session client and checks profile_id.
import "server-only";
import type { AdvisorAnswerView, ChatTurnInput, ConversationSummary, SavedMessage } from "@/components/advisor/types";
import { createClient } from "@/lib/supabase/server";

const MAX_CONVERSATIONS = 25;
const MAX_TITLE_CHARS = 60;

interface ConversationRow { id: string; created_at: string }
interface MessageRow { id: string; conversation_id: string; role: "user" | "assistant"; content: unknown; created_at: string }

function shortTitle(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > MAX_TITLE_CHARS ? `${clean.slice(0, MAX_TITLE_CHARS - 1).trimEnd()}…` : clean;
}

function readUserText(content: unknown): string | null {
  if (content && typeof content === "object" && "text" in content) {
    const text = (content as { text: unknown }).text;
    if (typeof text === "string" && text.trim()) return text;
  }
  return null;
}

function readAssistantPayload(content: unknown): { answer: AdvisorAnswerView; steps: string[] } | null {
  if (!content || typeof content !== "object" || !("answer" in content)) return null;
  const raw = content as { answer: unknown; steps?: unknown };
  if (!raw.answer || typeof raw.answer !== "object") return null;
  const answer = raw.answer as AdvisorAnswerView;
  if (!Array.isArray(answer.cards) || !Array.isArray(answer.warnings) || !Array.isArray(answer.followUps) || !Array.isArray(answer.tasks)) {
    return null;
  }
  const steps = Array.isArray(raw.steps) ? raw.steps.filter((s): s is string => typeof s === "string") : [];
  return { answer, steps };
}

/** Recent non-empty conversations for this student, newest first, titled by their first question. */
export async function listConversations(profileId: string): Promise<ConversationSummary[]> {
  try {
    const db = await createClient();
    const { data: rows, error } = await db
      .from("conversations")
      .select("id, created_at")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false })
      .limit(MAX_CONVERSATIONS)
      .returns<ConversationRow[]>();
    if (error || !rows?.length) return [];

    const ids = rows.map((r) => r.id);
    const { data: firstMessages } = await db
      .from("messages")
      .select("conversation_id, role, content, created_at")
      .in("conversation_id", ids)
      .eq("role", "user")
      .order("created_at", { ascending: true })
      .returns<Pick<MessageRow, "conversation_id" | "role" | "content" | "created_at">[]>();

    const titles = new Map<string, string>();
    for (const msg of firstMessages ?? []) {
      if (titles.has(msg.conversation_id)) continue;
      const text = readUserText(msg.content);
      if (text) titles.set(msg.conversation_id, shortTitle(text));
    }
    // Skip legacy empty conversations rows written before message history was persisted.
    return rows.flatMap((row) => {
      const title = titles.get(row.id);
      return title ? [{ id: row.id, title, createdAt: row.created_at }] : [];
    });
  } catch {
    return [];
  }
}

/** True only if this conversation belongs to the current student. */
export async function ownsConversation(profileId: string, conversationId: string): Promise<boolean> {
  const db = await createClient();
  const { data } = await db
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("profile_id", profileId)
    .maybeSingle<{ id: string }>();
  return data != null;
}

/** All saved messages for one owned conversation, oldest first. null = not found or not owned. */
export async function loadConversationMessages(profileId: string, conversationId: string): Promise<SavedMessage[] | null> {
  const db = await createClient();
  const owned = await ownsConversation(profileId, conversationId);
  if (!owned) return null;

  const { data, error } = await db
    .from("messages")
    .select("id, conversation_id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .returns<MessageRow[]>();
  if (error || !data) return null;

  const messages: SavedMessage[] = [];
  for (const row of data) {
    if (row.role === "user") {
      const text = readUserText(row.content);
      if (text) messages.push({ id: row.id, role: "user", text });
    } else {
      const parsed = readAssistantPayload(row.content);
      if (parsed) messages.push({ id: row.id, role: "assistant", answer: parsed.answer, steps: parsed.steps });
    }
  }
  return messages;
}

/** Recent saved turns for server-side AI recall (never trusts forged client history once a thread is saved). */
export async function loadRecentChatTurns(
  profileId: string,
  conversationId: string,
  maxTurns: number,
  maxChars: number,
): Promise<ChatTurnInput[]> {
  const saved = await loadConversationMessages(profileId, conversationId);
  if (!saved?.length) return [];
  const turns: ChatTurnInput[] = [];
  for (const msg of saved) {
    if (msg.role === "user" && msg.text) turns.push({ role: "user", content: msg.text.slice(0, maxChars) });
    else if (msg.role === "assistant" && msg.answer?.message && !msg.answer.savedExample) {
      turns.push({ role: "assistant", content: msg.answer.message.slice(0, maxChars) });
    }
  }
  const sliced = turns.slice(-maxTurns);
  return sliced[0]?.role === "assistant" ? sliced.slice(1) : sliced;
}

/** Saves one verified user question + assistant answer pair. Creates the conversation row when null. */
export async function saveExchange(input: {
  profileId: string;
  conversationId: string | null;
  question: string;
  answer: AdvisorAnswerView;
  steps: string[];
}): Promise<{ conversationId: string; title: string } | null> {
  try {
    const db = await createClient();
    let conversationId = input.conversationId;
    if (!conversationId) {
      const created = await db
        .from("conversations")
        .insert({ profile_id: input.profileId })
        .select("id")
        .single<{ id: string }>();
      if (created.error || !created.data) return null;
      conversationId = created.data.id;
    }

    const userInsert = await db.from("messages").insert({
      conversation_id: conversationId,
      role: "user",
      content: { text: input.question },
    });
    if (userInsert.error) return null;

    const assistantInsert = await db.from("messages").insert({
      conversation_id: conversationId,
      role: "assistant",
      content: { answer: input.answer, steps: input.steps },
    });
    if (assistantInsert.error) return null;

    return { conversationId, title: shortTitle(input.question) };
  } catch {
    return null;
  }
}

/** Deletes one conversation owned by this student (messages cascade via FK). */
export async function deleteConversation(profileId: string, conversationId: string): Promise<boolean> {
  const db = await createClient();
  const { error } = await db
    .from("conversations")
    .delete()
    .eq("id", conversationId)
    .eq("profile_id", profileId);
  return !error;
}
