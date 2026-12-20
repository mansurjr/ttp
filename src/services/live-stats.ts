// Public "Live numbers" (user decision, 20 Dec 2026). Server only. Reads the admin report with the service-role
// client and keeps only totals (src/logic/live-stats.ts): no email or user row ever leaves this file.
import "server-only";
import { INSIGHTS_MIN_GROUP } from "@/config/insights";
import { LIVE_STATS } from "@/config/settings";
import { parseAdminList } from "@/logic/admin-access";
import { buildLiveStats, type LiveStats } from "@/logic/live-stats";
import { loadAdminData } from "./admin";

// One read per minute at most, for every visitor together: the admin report lists every user.
let memo: { at: number; stats: LiveStats; loadedAt: string } | null = null;

export async function loadLiveStats(): Promise<{ stats: LiveStats; loadedAt: string }> {
  if (memo && Date.now() - memo.at < LIVE_STATS.ttlMs) return memo;
  const { report, loadedAt } = await loadAdminData();
  const team = parseAdminList({ ADMIN_USER_IDS: process.env.ADMIN_USER_IDS, ADMIN_GOOGLE_EMAILS: process.env.ADMIN_GOOGLE_EMAILS });
  const stats = buildLiveStats(report, team, { minGroup: INSIGHTS_MIN_GROUP, days: LIVE_STATS.days });
  memo = { at: Date.now(), stats, loadedAt };
  return memo;
}
