"use server";
// Student Roadmap CRUD Server Actions (spec F10, 7.4). Every call validates with Zod, reads student from session,
// enforces rate limits, and goes through RLS.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { roadmapText } from "@/content/roadmap";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { TaskPriority, TaskStatus } from "@/services/roadmap";
import { getStudent } from "@/services/student";

type ActionResult<T> = { success: true; data: T; error: null } | { success: false; data: null; error: string };

const fail = (error: string): ActionResult<never> => ({ success: false, data: null, error });

const TaskInput = z.object({
  title: z.string().trim().min(1, roadmapText.errors.titleRequired).max(200),
  description: z.string().trim().max(1000).optional().default(""),
  dueDate: z.union([z.iso.date(), z.literal(""), z.null()]).optional().transform((v) => (v ? v : null)),
  priority: z.enum(["urgent", "high", "normal", "low"]).default("normal"),
  universityId: z.union([z.uuid(), z.literal(""), z.null()]).optional().transform((v) => (v ? v : null)),
});

async function requireStudent() {
  const student = await getStudent();
  if (!student) return null;
  if (!checkRateLimit("roadmap-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return "rate_limited" as const;
  }
  return student;
}

export async function createRoadmapTask(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = TaskInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? roadmapText.errors.invalid);
  const student = await requireStudent();
  if (!student || student === "rate_limited") return fail(roadmapText.errors.failed);

  const db = await createClient();
  const { data, error } = await db
    .from("tasks")
    .insert({
      profile_id: student.profileId,
      university_id: parsed.data.universityId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      due_date: parsed.data.dueDate,
      priority: parsed.data.priority,
      status: "not_started",
      created_by: "student",
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !data) {
    console.error("[roadmap] create task failed:", error?.code ?? "unknown");
    return fail(roadmapText.errors.failed);
  }
  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
  return { success: true, data: { id: data.id }, error: null };
}

export async function updateRoadmapTask(input: unknown): Promise<ActionResult<{ id: string; title: string; description: string | null; dueDate: string | null; priority: TaskPriority; universityId: string | null }>> {
  const parsed = TaskInput.extend({ id: z.uuid() }).safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? roadmapText.errors.invalid);
  const student = await requireStudent();
  if (!student || student === "rate_limited") return fail(roadmapText.errors.failed);

  const db = await createClient();
  const { data, error } = await db
    .from("tasks")
    .update({
      title: parsed.data.title,
      description: parsed.data.description || null,
      due_date: parsed.data.dueDate,
      priority: parsed.data.priority,
      university_id: parsed.data.universityId,
    })
    .eq("id", parsed.data.id)
    .eq("profile_id", student.profileId)
    .select("id")
    .maybeSingle<{ id: string }>();
  if (error || !data) {
    console.error("[roadmap] update task failed:", error?.code ?? "unknown");
    return fail(roadmapText.errors.failed);
  }
  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
  return {
    success: true,
    data: {
      id: data.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      dueDate: parsed.data.dueDate,
      priority: parsed.data.priority,
      universityId: parsed.data.universityId,
    },
    error: null,
  };
}

export async function setRoadmapTaskStatus(input: unknown): Promise<ActionResult<{ id: string; status: TaskStatus }>> {
  const parsed = z.object({ id: z.uuid(), status: z.enum(["not_started", "in_progress", "done"]) }).safeParse(input);
  if (!parsed.success) return fail(roadmapText.errors.invalid);
  const student = await requireStudent();
  if (!student || student === "rate_limited") return fail(roadmapText.errors.failed);

  const db = await createClient();
  const { data, error } = await db
    .from("tasks")
    .update({
      status: parsed.data.status,
      completed_at: parsed.data.status === "done" ? new Date().toISOString() : null,
    })
    .eq("id", parsed.data.id)
    .eq("profile_id", student.profileId)
    .select("id")
    .maybeSingle<{ id: string }>();
  if (error || !data) {
    console.error("[roadmap] status update failed:", error?.code ?? "unknown");
    return fail(roadmapText.errors.failed);
  }
  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
  return { success: true, data: { id: data.id, status: parsed.data.status }, error: null };
}

export async function deleteRoadmapTask(taskId: unknown): Promise<ActionResult<{ deleted: true }>> {
  const parsed = z.uuid().safeParse(taskId);
  if (!parsed.success) return fail(roadmapText.errors.invalid);
  const student = await requireStudent();
  if (!student || student === "rate_limited") return fail(roadmapText.errors.failed);

  const db = await createClient();
  const { data, error } = await db
    .from("tasks")
    .delete()
    .eq("id", parsed.data)
    .eq("profile_id", student.profileId)
    .select("id");
  if (error || !data?.length) {
    console.error("[roadmap] delete task failed:", error?.code ?? "unknown");
    return fail(roadmapText.errors.failed);
  }
  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
  return { success: true, data: { deleted: true }, error: null };
}
