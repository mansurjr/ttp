// Public "Live numbers" page (user decision, 20 Dec 2026: show the jury real users; not in spec v4.0).
// Totals only, from the admin report: no emails, no names, no single person. The team's own accounts (the admin
// list) are left out, and a country is named only when at least `minGroup` students chose it.
import type { AdminReport, Count } from "./admin";
import type { AdminList } from "./admin-access";

export interface LiveStats {
  /** The day the first real account was made (UTC), or null before any. */
  since: string | null;
  /** Accounts with an email or Google, without the team. */
  accounts: number;
  google: number;
  /** People who tried the app without an account. */
  guests: number;
  /** Plans built by real people (accounts and guests), without old demo copies. */
  plans: number;
  /** Advisor questions in the report window. */
  advisorQuestions: number;
  countries: number;
  /** Citizenship countries with at least `minGroup` plans, largest first. */
  topCountries: Count[];
  daily: { date: string; registered: number; guests: number }[];
}

export function buildLiveStats(report: AdminReport, team: AdminList, input: { minGroup: number; days: number }): LiveStats {
  const isTeam = (row: { id: string; email: string | null }) =>
    team.userIds.has(row.id) || (row.email != null && team.googleEmails.has(row.email.toLowerCase()));
  const people = report.users.filter((row) => !isTeam(row));
  const accounts = people.filter((row) => row.kind !== "guest");
  const firstJoined = accounts.map((row) => row.joinedAt).sort()[0] ?? null;

  return {
    since: firstJoined ? firstJoined.slice(0, 10) : null,
    accounts: accounts.length,
    google: accounts.filter((row) => row.kind === "google").length,
    guests: people.length - accounts.length,
    plans: people.filter((row) => row.plan === "yes").length,
    advisorQuestions: people.reduce((sum, row) => sum + row.advisorQuestions, 0),
    countries: report.countries.table.filter((row) => row.citizens > 0).length,
    topCountries: report.countries.citizenship.filter((c) => c.count >= input.minGroup),
    daily: report.daily.slice(-input.days).map(({ date, registered, guests }) => ({ date, registered, guests })),
  };
}
