"use server";
// "Refresh" on the AI profile report (spec F8, 6.6) and student activity CRUD (public.activities, RLS own rows only).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ReportState } from "@/components/profile/types";
import { profileText } from "@/content/profile";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { loadProfileReport } from "@/services/report";
import { getStudent } from "@/services/student";

export async function refreshReport(): Promise<ReportState> {
  try {
    const student = await getStudent();
    if (!student) return { status: "no_student" };
    if (!checkRateLimit("report-refresh", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
      return { status: "busy" };
    }
    return await loadProfileReport(null, { manual: true });
  } catch (error) {
    console.error("[report] refresh failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return { status: "busy" };
  }
}

const optNum = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(min).max(max).nullable());

const ActivityInput = z.object({
  name: z.string().trim().min(1, profileText.activities.errorName).max(120),
  role: z.string().trim().max(80).optional().default(""),
  category: z.string().trim().max(60).optional().default(""),
  description: z.string().trim().max(400).optional().default(""),
  hoursPerWeek: optNum(0.5, 100),
  weeksPerYear: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(1).max(52).nullable()),
});

export interface SavedActivity {
  id: string;
  name: string;
  category: string | null;
  role: string | null;
  description: string | null;
  hours_per_week: number | null;
  weeks_per_year: number | null;
}

export async function addActivity(input: unknown): Promise<{ success: true; data: SavedActivity; error: null } | { success: false; data: null; error: string }> {
  const parsed = ActivityInput.safeParse(input);
  if (!parsed.success) {
    return { success: false, data: null, error: parsed.error.issues[0]?.message ?? profileText.activities.errorFailed };
  }
  const student = await getStudent();
  if (!student || !checkRateLimit("profile-activity", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { success: false, data: null, error: profileText.activities.errorFailed };
  }

  const db = await createClient();
  const { data, error } = await db
    .from("activities")
    .insert({
      profile_id: student.profileId,
      name: parsed.data.name,
      role: parsed.data.role || null,
      category: parsed.data.category || null,
      description: parsed.data.description || null,
      hours_per_week: parsed.data.hoursPerWeek,
      weeks_per_year: parsed.data.weeksPerYear,
    })
    .select("id, name, category, role, description, hours_per_week, weeks_per_year")
    .single<SavedActivity>();
  if (error || !data) {
    console.error("[profile] add activity failed:", error?.code ?? "unknown");
    return { success: false, data: null, error: profileText.activities.errorFailed };
  }
  revalidatePath("/profile");
  revalidatePath("/studio");
  return {
    success: true,
    data: {
      ...data,
      hours_per_week: data.hours_per_week != null ? Number(data.hours_per_week) : null,
    },
    error: null,
  };
}

export async function deleteActivity(activityId: unknown): Promise<{ success: true; data: { id: string }; error: null } | { success: false; data: null; error: string }> {
  const parsed = z.uuid().safeParse(activityId);
  if (!parsed.success) return { success: false, data: null, error: profileText.activities.errorFailed };
  const student = await getStudent();
  if (!student || !checkRateLimit("profile-activity", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { success: false, data: null, error: profileText.activities.errorFailed };
  }

  const db = await createClient();
  const { error } = await db
    .from("activities")
    .delete()
    .eq("id", parsed.data)
    .eq("profile_id", student.profileId);
  if (error) {
    console.error("[profile] delete activity failed:", error.code ?? "unknown");
    return { success: false, data: null, error: profileText.activities.errorFailed };
  }
  revalidatePath("/profile");
  revalidatePath("/studio");
  return { success: true, data: { id: parsed.data }, error: null };
}
