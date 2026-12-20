"use server";
// Saves or removes a student's chosen Next Best Move path in public.chosen_paths (spec 2.4).
// The student's saved profile is NEVER modified here — the chosen path is stored as its own record.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { findOpportunities } from "@/logic/opportunities";
import { loadCheckedRecords, loadRates } from "@/services/catalog";
import { getStudent, todayIso } from "@/services/student";

const PathId = z.string().trim().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/);
const Uuid = z.uuid();

export type ChoosePathResult =
  | { success: true; data: { pathId: string; chosen: boolean }; error: null }
  | { success: false; data: null; error: string };

export async function choosePath(pathId: unknown): Promise<ChoosePathResult> {
  const parsed = PathId.safeParse(pathId);
  if (!parsed.success) return { success: false, data: null, error: "Invalid path." };

  const student = await getStudent();
  if (!student) return { success: false, data: null, error: "Sign in and build your plan first." };
  if (!checkRateLimit("next-move-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { success: false, data: null, error: "Too many requests. Wait a moment and try again." };
  }

  // Recompute server-side so the client can never forge scenario details or opened_program_ids.
  const [records, { rates }] = await Promise.all([loadCheckedRecords(), loadRates()]);
  const result = findOpportunities({ student: student.input, records, rates, today: todayIso(student.timeZone) });
  const path = result.paths.find((p) => p.id === parsed.data);
  if (!path || !path.opened.length) {
    return { success: false, data: null, error: "This path no longer opens a new program." };
  }

  const programIds = path.opened
    .map((o) => o.programId)
    .filter((id): id is string => Boolean(id) && Uuid.safeParse(id).success);

  const db = await createClient();
  const { data: existing } = await db
    .from("chosen_paths")
    .select("id")
    .eq("profile_id", student.profileId)
    .eq("path_id", path.id)
    .maybeSingle<{ id: string }>();

  if (existing) {
    const { error } = await db
      .from("chosen_paths")
      .update({
        scenario_type: path.kind,
        change: path.change,
        opened_program_ids: programIds,
        approved_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .eq("profile_id", student.profileId);
    if (error) {
      console.error("[next-move] update chosen_path failed:", error.code ?? "unknown");
      return { success: false, data: null, error: "Could not save this path. Try again." };
    }
  } else {
    const { error } = await db.from("chosen_paths").insert({
      profile_id: student.profileId,
      path_id: path.id,
      scenario_type: path.kind,
      change: path.change,
      opened_program_ids: programIds,
    });
    if (error && error.code !== "23505") {
      console.error("[next-move] insert chosen_path failed:", error.code ?? "unknown");
      return { success: false, data: null, error: "Could not save this path. Try again." };
    }
  }

  revalidatePath("/next-move");
  revalidatePath("/studio");
  revalidatePath("/dashboard");
  return { success: true, data: { pathId: path.id, chosen: true }, error: null };
}

export async function removeChosenPath(pathId: unknown): Promise<ChoosePathResult> {
  const parsed = PathId.safeParse(pathId);
  if (!parsed.success) return { success: false, data: null, error: "Invalid path." };

  const student = await getStudent();
  if (!student) return { success: false, data: null, error: "Sign in and build your plan first." };
  if (!checkRateLimit("next-move-action", [{ key: `u|${student.profileId}`, limit: RATE_LIMITS.actionUser }]).allowed) {
    return { success: false, data: null, error: "Too many requests. Wait a moment and try again." };
  }

  const db = await createClient();
  const { error } = await db
    .from("chosen_paths")
    .delete()
    .eq("profile_id", student.profileId)
    .eq("path_id", parsed.data);
  if (error) {
    console.error("[next-move] delete chosen_path failed:", error.code ?? "unknown");
    return { success: false, data: null, error: "Could not remove this path. Try again." };
  }

  revalidatePath("/next-move");
  revalidatePath("/studio");
  revalidatePath("/dashboard");
  return { success: true, data: { pathId: parsed.data, chosen: false }, error: null };
}
