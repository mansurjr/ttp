// Loads the student's saved roadmap tasks (public.tasks, RLS own rows only). Server only.
import "server-only";
import { createClient } from "@/lib/supabase/server";
import { loadCheckedRecords } from "./catalog";
import { getStudent, type Student } from "./student";

export type TaskStatus = "not_started" | "in_progress" | "done";
export type TaskPriority = "urgent" | "high" | "normal" | "low";

export interface RoadmapTaskView {
  id: string;
  universityId: string | null;
  universityName: string | null;
  universitySlug: string | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  createdBy: "student" | "ai" | "code";
  completedAt: string | null;
}

export interface RoadmapUniversityOption {
  id: string;
  name: string;
  slug: string;
}

export interface RoadmapData {
  student: Student;
  tasks: RoadmapTaskView[];
  universities: RoadmapUniversityOption[];
}

interface TaskRow {
  id: string;
  university_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: string | null;
  status: string;
  created_by: string;
  completed_at: string | null;
}

const VALID_STATUS: ReadonlySet<string> = new Set(["not_started", "in_progress", "done"]);
const VALID_PRIORITY: ReadonlySet<string> = new Set(["urgent", "high", "normal", "low"]);

/** Loads all tasks for this student, open tasks first, ordered by due date then title. */
export async function loadRoadmap(knownStudent?: Student | null): Promise<RoadmapData | null> {
  const student = knownStudent ?? (await getStudent());
  if (!student) return null;

  const db = await createClient();
  const [tasksRes, checked] = await Promise.all([
    db
      .from("tasks")
      .select("id, university_id, title, description, due_date, priority, status, created_by, completed_at")
      .eq("profile_id", student.profileId)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("title", { ascending: true })
      .returns<TaskRow[]>(),
    loadCheckedRecords(),
  ]);

  const byId = new Map(checked.map((r) => [r.university.id, { id: r.university.id, name: r.university.name, slug: r.university.slug }]));
  const extraIds = [...new Set((tasksRes.data ?? []).map((t) => t.university_id).filter((id): id is string => Boolean(id) && !byId.has(id!)))];
  if (extraIds.length) {
    const { data: extraUnis } = await db
      .from("universities")
      .select("id, name, slug")
      .in("id", extraIds)
      .returns<RoadmapUniversityOption[]>();
    for (const u of extraUnis ?? []) byId.set(u.id, u);
  }

  const tasks: RoadmapTaskView[] = (tasksRes.data ?? []).map((row) => {
    const uni = row.university_id ? byId.get(row.university_id) ?? null : null;
    const status: TaskStatus = VALID_STATUS.has(row.status) ? (row.status as TaskStatus) : "not_started";
    const priority: TaskPriority = row.priority && VALID_PRIORITY.has(row.priority) ? (row.priority as TaskPriority) : "normal";
    const createdBy = row.created_by === "ai" || row.created_by === "code" ? row.created_by : "student";
    return {
      id: row.id,
      universityId: row.university_id,
      universityName: uni?.name ?? null,
      universitySlug: uni?.slug ?? null,
      title: row.title,
      description: row.description,
      dueDate: row.due_date,
      priority,
      status,
      createdBy,
      completedAt: row.completed_at,
    };
  });

  // Keep open tasks above completed ones while preserving due-date ordering within each group.
  tasks.sort((a, b) => Number(a.status === "done") - Number(b.status === "done"));

  return {
    student,
    tasks,
    universities: checked.map((r) => ({ id: r.university.id, name: r.university.name, slug: r.university.slug })),
  };
}
