// The unsaved draft, kept in this browser only (owner decision, 20 Dec 2026), so a closed tab or a lost connection
// does not lose the student's words. The server stores nothing until Save version (spec 7.5). Storage can be
// missing or full (private windows, blocked site data), so every read and write is guarded and the page works
// without it. What comes back is checked with Zod like any other input.
import { z } from "zod";
import { RichDocSchema } from "@/logic/essay-doc";
import { ESSAY_FOCUSES, ESSAY_KINDS } from "@/logic/essay-kinds";

const LocalDraftSchema = z.object({
  v: z.literal(1),
  savedAt: z.string().max(40),
  /** The saved version this draft started from, or null for an essay that was never saved. */
  basedOn: z.number().int().min(1).nullable(),
  kind: z.enum(ESSAY_KINDS),
  focus: z.enum(ESSAY_FOCUSES),
  title: z.string().max(120),
  limit: z.object({ value: z.string().max(7), unit: z.enum(["words", "characters"]) }),
  questions: z.array(z.string().max(2000)).min(1).max(3),
  docs: z.array(RichDocSchema).min(1).max(3),
});
export type LocalDraft = z.infer<typeof LocalDraftSchema>;

export function readLocalDraft(key: string): LocalDraft | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = LocalDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.questions.length === parsed.data.docs.length ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeLocalDraft(key: string, draft: LocalDraft): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Storage is full or blocked: the draft stays in the editor only.
  }
}

export function clearLocalDraft(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing to clear.
  }
}
