// Text for the public "Live numbers" page (user decision, 20 Dec 2026).
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export const liveText = {
  metaTitle: "Live numbers | TopTierPrep AI",
  title: "Live numbers",
  lead: "Real students using TopTierPrep AI, counted straight from our database. Our own team accounts are not counted.",
  since: (day: string) => `Since the first account on ${day}.`,
  updated: (time: string) => `Updated ${time} (UTC). Refreshes every minute.`,
  tiles: {
    label: "Totals",
    accounts: "Student accounts",
    google: "Signed in with Google",
    plans: "Plans built",
    advisor: "Advisor questions (30 days)",
    countries: "Countries",
    guests: "Tried without an account",
  },
  daily: {
    title: "New people per day, last 14 days (UTC)",
    registered: "Accounts",
    guests: "Without an account",
    row: (accounts: number, guests: number) => `${plural(accounts, "account", "accounts")}, ${guests} without an account`,
    empty: "No new people in the last 14 days.",
  },
  countries: {
    title: "Where students come from",
    note: (min: number) => `Countries with at least ${min} students. Smaller groups stay hidden for privacy.`,
    series: "Students",
    empty: "No country has enough students to show yet.",
  },
  cta: "Build my plan",
};
