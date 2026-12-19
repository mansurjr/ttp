// Reads everything the admin panel shows (user decision, 20 Dec 2026; not in spec v4.0). Server only, read only.
// Every caller must have passed requireAdmin() (src/lib/admin-access.ts): this uses the service-role client and
// returns full emails. The math is in src/logic/admin.ts.
import "server-only";
import type { User } from "@supabase/supabase-js";
import { ADMIN } from "@/config/admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildAdminReport, userKind, type AdminEvent, type AdminProfile, type AdminReport, type AdminUser, type AdvisorUse } from "@/logic/admin";
import { todayIso } from "./student";
import { visitorHash } from "./tracking";

const PAGE = 1000; // PostgREST returns at most 1000 rows per request
const DAY_MS = 86_400_000;

type Db = ReturnType<typeof createAdminClient>;

async function readAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error) throw new Error(`Admin read failed: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Every sign-in account, page by page. */
async function listAllUsers(db: Db): Promise<User[]> {
  const users: User[] = [];
  for (let page = 1; page <= ADMIN.maxUserPages; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: ADMIN.usersPerPage });
    if (error) throw new Error(`Admin read failed: ${error.message}`);
    users.push(...data.users);
    if (data.users.length < ADMIN.usersPerPage) break;
  }
  return users;
}

/** Sign-in methods of an account, from its identities and from what the sign-in server noted. */
function providersOf(user: User): string[] {
  const listed: unknown = user.app_metadata?.providers;
  return [
    ...(user.identities ?? []).map((i) => i.provider),
    ...(Array.isArray(listed) ? listed.filter((p): p is string => typeof p === "string") : []),
    ...(typeof user.app_metadata?.provider === "string" ? [user.app_metadata.provider] : []),
  ];
}

interface ProfileRow {
  id: string; user_id: string; citizenship: string | null; residence_country: string | null; major: string | null;
  wanted_countries: string[] | null; is_demo_copy: boolean; updated_at: string | null;
}
interface EventRow { event: string; created_at: string; visitor: string | null; detail: Record<string, unknown> | null }
interface AdvisorRow { profile_id: string; date: string; questions: number }

export interface AdminData {
  report: AdminReport;
  /** When the numbers were read, ISO. */
  loadedAt: string;
}

export async function loadAdminData(): Promise<AdminData> {
  const db = createAdminClient();
  const today = todayIso();
  const firstDay = new Date(Date.parse(`${today}T00:00:00Z`) - (ADMIN.days - 1) * DAY_MS).toISOString().slice(0, 10);

  // Only the fields the panel shows: no names, no scores, no advisor messages.
  const [users, profiles, events, advisor] = await Promise.all([
    listAllUsers(db),
    readAll<ProfileRow>((from, to) =>
      db.from("profiles").select("id, user_id, citizenship, residence_country, major, wanted_countries, is_demo_copy, updated_at").order("id").range(from, to)),
    readAll<EventRow>((from, to) =>
      db.from("usage_events").select("event, created_at, visitor, detail").gte("created_at", `${firstDay}T00:00:00Z`).order("created_at").range(from, to)),
    readAll<AdvisorRow>((from, to) =>
      db.from("ai_usage").select("profile_id, date, questions").gte("date", firstDay).order("date").order("profile_id").range(from, to)),
  ]);

  const report = buildAdminReport({
    users: users.map<AdminUser>((u) => ({
      id: u.id,
      email: u.email || null,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      kind: userKind({ isAnonymous: u.is_anonymous === true, providers: providersOf(u) }),
      visitor: visitorHash(u.id),
    })),
    profiles: profiles.map<AdminProfile>((p) => ({
      userId: p.user_id,
      profileId: p.id,
      citizenship: p.citizenship,
      residenceCountry: p.residence_country,
      major: p.major,
      wantedCountries: p.wanted_countries ?? [],
      isDemo: p.is_demo_copy,
      updatedAt: p.updated_at,
    })),
    events: events.map<AdminEvent>((e) => ({ event: e.event, createdAt: e.created_at, visitor: e.visitor, detail: e.detail })),
    advisor: advisor.map<AdvisorUse>((a) => ({ profileId: a.profile_id, date: a.date, questions: Number(a.questions) })),
    today,
    settings: ADMIN,
  });
  return { report, loadedAt: new Date().toISOString() };
}
