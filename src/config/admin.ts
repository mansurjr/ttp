// Admin panel settings (user decision, 20 Dec 2026; not in spec v4.0). Product settings, not statistics.

export const ADMIN = {
  /** Days in the growth charts, the usage lists and the advisor count. */
  days: 30,
  /** "New" and "active" tiles: the last 7 days. */
  recentDays: 7,
  /** "Since launch" chart: new accounts per hour over the last 48 hours. */
  hours: 48,
  /** Countries in each country chart (the table below it lists all of them). */
  topCountries: 15,
  /** Rows in each usage list. */
  topItems: 10,
  /** Rows shown in the users table after the filter and the search. */
  tableRows: 100,
  /** Newest users sent to the page, so the filter and the search work in the browser. */
  loadedRows: 2000,
  /** auth.admin.listUsers page size (the sign-in server's maximum) and a stop, so a bug never loops forever. */
  usersPerPage: 1000,
  maxUserPages: 100,
} as const;
