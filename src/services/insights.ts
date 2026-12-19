// Loads anonymous events and profile fields for the Insights dashboard (spec 1.7). Server only.
// Only the fields the charts need are read: no names, no emails, no scores.
import "server-only";
import { INSIGHTS_DAYS } from "@/config/insights";
import { createAdminClient } from "@/lib/supabase/admin";
import { toUsdCents } from "@/logic/funding";
import { buildInsights, type InsightEvent, type InsightProfile, type Insights } from "@/logic/insights";
import { loadRates } from "./catalog";
import { todayIso } from "./student";

const PAGE = 1000; // PostgREST returns at most 1000 rows per request

async function readAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error) throw new Error(`Insights read failed: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export async function loadInsights(): Promise<Insights> {
  const db = createAdminClient();
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [events, profiles, { rates }] = await Promise.all([
    readAll<{ event: string; created_at: string; visitor: string | null; detail: Record<string, unknown> | null }>((from, to) =>
      db.from("usage_events").select("event, created_at, visitor, detail").gte("created_at", since).order("created_at").range(from, to)),
    readAll<{ citizenship: string | null; major: string | null; wanted_countries: string[] | null; budget_amount: number | null; budget_currency: string | null; is_demo_copy: boolean }>((from, to) =>
      db.from("profiles").select("citizenship, major, wanted_countries, budget_amount, budget_currency, is_demo_copy").range(from, to)),
    loadRates(),
  ]);

  const toUsd = (amount: number | null, currency: string | null): number | null => {
    if (amount == null || !currency || (currency !== "USD" && !rates[currency])) return null;
    return Math.round(toUsdCents(Number(amount), currency, rates) / 100);
  };

  return buildInsights({
    events: events.map<InsightEvent>((e) => ({ event: e.event, createdAt: e.created_at, visitor: e.visitor, detail: e.detail })),
    profiles: profiles.map<InsightProfile>((p) => ({
      citizenship: p.citizenship,
      major: p.major,
      wantedCountries: p.wanted_countries ?? [],
      budgetUsd: toUsd(p.budget_amount, p.budget_currency),
      isDemo: p.is_demo_copy,
    })),
    today: todayIso(),
    days: INSIGHTS_DAYS,
  });
}

/** Names for the viewed-university slugs, so the chart shows "MIT" and not a slug. */
export async function loadUniversityNames(slugs: string[]): Promise<Record<string, string>> {
  if (!slugs.length) return {};
  const { data, error } = await createAdminClient().from("universities").select("slug, name").in("slug", slugs);
  if (error) throw new Error(`Insights read failed: ${error.message}`);
  return Object.fromEntries((data ?? []).map((u) => [u.slug, u.name]));
}
