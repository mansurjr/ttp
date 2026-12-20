// Persistent AI advisor chat history using the existing conversations + messages tables (RLS: own rows only).
// Server-only: every query runs through the authenticated student's session client and checks profile_id.
import "server-only";
import { taskProposalKey } from "@/ai/task-dates";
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

    const { data: firstMessages } = await db
      .from("messages")
      .select("conversation_id, role, content, created_at")
      .in("conversation_id", rows.map((r) => r.id))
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
  if (!(await ownsConversation(profileId, conversationId))) return null;
  const db = await createClient();
  const [{ data, error }, { data: savedTasks }] = await Promise.all([
    db
      .from("messages")
      .select("id, conversation_id, role, content, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .returns<MessageRow[]>(),
    db
      .from("tasks")
      .select("proposal_key, university_id, title")
      .eq("profile_id", profileId)
      .returns<{ proposal_key: string | null; university_id: string | null; title: string }[]>(),
  ]);
  if (error || !data) return null;

  const existingKeys = new Set<string>();
  for (const row of savedTasks ?? []) {
    if (row.proposal_key) existingKeys.add(row.proposal_key);
    existingKeys.add(taskProposalKey(row.university_id, row.title));
  }

  const messages: SavedMessage[] = [];
  for (const row of data) {
    if (row.role === "user") {
      const text = readUserText(row.content);
      if (text) messages.push({ id: row.id, role: "user", text });
    } else if (row.content && typeof row.content === "object" && "answer" in row.content) {
      // Validate saved assistant payload shape before exposing it to the UI.
      const raw = row.content as { answer: unknown; steps?: unknown; taskDecisions?: unknown };
      const answer = raw.answer as AdvisorAnswerView | null;
      if (answer && typeof answer === "object" && Array.isArray(answer.cards) && Array.isArray(answer.warnings) && Array.isArray(answer.followUps) && Array.isArray(answer.tasks)) {
        const steps = Array.isArray(raw.steps) ? raw.steps.filter((s): s is string => typeof s === "string") : [];
        const decisions = raw.taskDecisions && typeof raw.taskDecisions === "object"
          ? (raw.taskDecisions as Record<string, unknown>)
          : {};
        const hydratedTasks = answer.tasks.map((task) => {
          const key = task.proposalKey || taskProposalKey(task.universityId, task.title);
          const storedDecision = decisions[key];
          const decision: "open" | "added" | "dismissed" = existingKeys.has(key)
            ? "added"
            : storedDecision === "dismissed"
              ? "dismissed"
              : storedDecision === "added"
                ? "added"
                : "open";
          return { ...task, proposalKey: key, decision };
        });
        messages.push({ id: row.id, role: "assistant", answer: { ...answer, tasks: hydratedTasks }, steps });
      }
    }
  }
  return messages;
}

/** Saves an Add or No thanks decision on one owned assistant message so reload restores it. */
export async function recordTaskDecision(input: {
  profileId: string;
  conversationId: string;
  messageId: string;
  proposalKey: string;
  decision: "added" | "dismissed";
}): Promise<boolean> {
  if (!(await ownsConversation(input.profileId, input.conversationId))) return false;
  const db = await createClient();
  const { data: msg } = await db
    .from("messages")
    .select("id, content")
    .eq("id", input.messageId)
    .eq("conversation_id", input.conversationId)
    .eq("role", "assistant")
    .maybeSingle<{ id: string; content: unknown }>();
  if (!msg || !msg.content || typeof msg.content !== "object") return false;
  const prev = msg.content as Record<string, unknown>;
  const prevDecisions = prev.taskDecisions && typeof prev.taskDecisions === "object"
    ? (prev.taskDecisions as Record<string, unknown>)
    : {};
  const nextContent = {
    ...prev,
    taskDecisions: { ...prevDecisions, [input.proposalKey]: input.decision },
  };
  const { error } = await db
    .from("messages")
    .update({ content: nextContent })
    .eq("id", input.messageId)
    .eq("conversation_id", input.conversationId);
  return !error;
}

/** Recent saved turns for server-side AI recall (never trusts client history once a thread is saved). */
export async function loadRecentChatTurns(profileId: string, conversationId: string, maxTurns: number, maxChars: number): Promise<ChatTurnInput[]> {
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
}): Promise<{ conversationId: string; title: string; assistantMessageId: string } | null> {
  try {
    const db = await createClient();
    let conversationId = input.conversationId;
    if (!conversationId) {
      const created = await db.from("conversations").insert({ profile_id: input.profileId }).select("id").single<{ id: string }>();
      if (created.error || !created.data) return null;
      conversationId = created.data.id;
    }

    const userInsert = await db.from("messages").insert({ conversation_id: conversationId, role: "user", content: { text: input.question } });
    if (userInsert.error) return null;

    const assistantInsert = await db
      .from("messages")
      .insert({
        conversation_id: conversationId,
        role: "assistant",
        content: { answer: input.answer, steps: input.steps },
      })
      .select("id")
      .single<{ id: string }>();
    if (assistantInsert.error || !assistantInsert.data) return null;

    return { conversationId, title: shortTitle(input.question), assistantMessageId: assistantInsert.data.id };
  } catch {
    return null;
  }
}

/** Deletes one conversation owned by this student (messages cascade via FK). */
export async function deleteConversation(profileId: string, conversationId: string): Promise<boolean> {
  const db = await createClient();
  const { error } = await db.from("conversations").delete().eq("id", conversationId).eq("profile_id", profileId);
  return !error;
}
