// Text of every email we send (spec 3.4: all interface text in one place). The stop page text is in account.ts.
// Short sentences that a student with IELTS 5.5 can understand. No promises (spec 1.6 rule 3).

const days = (n: number) => (n === 1 ? "1 day" : `${n} days`);

/** "closes today", "closes tomorrow", "closes in 7 days". */
export function closesIn(daysLeft: number): string {
  if (daysLeft <= 0) return "closes today";
  if (daysLeft === 1) return "closes tomorrow";
  return `closes in ${days(daysLeft)}`;
}

export const emailText = {
  brand: "TopTierPrep AI",
  greeting: (firstName: string | null) => (firstName ? `Hi ${firstName},` : "Hi,"),
  buttonFallback: "If the button does not work, copy this link into your browser:",
  footer: {
    reminders: "You get this email because you turned on deadline reminders in TopTierPrep AI.",
    digest: "You get this email because you turned on the weekly plan email in TopTierPrep AI.",
    welcome: "You get this email once, because you created an account on TopTierPrep AI.",
    unsubscribe: "Stop reminder emails",
    manage: "Choose which emails you get",
    replies: "Questions? Reply to this email.",
    noPromise: "Dates come from official university pages. Always check the official page before you apply.",
  },
  deadline: {
    checkTime: "Check the time on the official page.",
    localTime: (date: string, time: string) => `That is ${time} on ${date} in Tashkent.`,
    lastCycle: "Last cycle date. This year's date is not confirmed yet.",
    kinds: { application: "Application", aid: "Financial aid" } as Record<string, string>,
  },
  reminder: {
    subjectOne: (name: string, daysLeft: number) => `${name}: deadline ${closesIn(daysLeft)}`,
    subjectMany: (count: number) => `${count} deadlines are coming up`,
    preheader: "Your next deadlines, with the official dates.",
    heading: (count: number) => (count === 1 ? "A deadline is coming up" : `${count} deadlines are coming up`),
    intro: "These deadlines are for universities on your lists. Plan your last steps now.",
    cta: "Open my plan",
  },
  digest: {
    subject: (deadlines: number, tasks: number) => {
      const parts = [deadlines ? `${deadlines} ${deadlines === 1 ? "deadline" : "deadlines"}` : "", tasks ? `${tasks} ${tasks === 1 ? "task" : "tasks"}` : ""].filter(Boolean);
      return parts.length ? `Your week: ${parts.join(" and ")}` : "Your week in TopTierPrep AI";
    },
    preheader: "Your deadlines and tasks for this week.",
    heading: "Your week",
    closingSoon: "Closing soon",
    deadlines: "Next deadlines",
    noDeadlines: "No open deadlines in the next 60 days.",
    tasks: "Tasks for this week",
    late: (daysLate: number) => `${days(daysLate)} late`,
    dueOn: (date: string) => `Due ${date}`,
    lists: (match: number, notYet: number, alsoWorth: number) =>
      `Your lists: ${match} Matches, ${notYet} Not Yet, ${alsoWorth} Also worth a look.`,
    cta: "Open my plan",
  },
  // Sent once, right after sign-up (src/services/welcome.ts). No promises (spec 1.6 rule 3).
  welcome: {
    subject: "Welcome to TopTierPrep AI",
    preheader: "Your account is ready. Here is what to do first.",
    heading: "Welcome to TopTierPrep AI",
    intro: "Your account is ready. Here is what to do next:",
    steps: [
      { title: "Build your plan", line: "Add your scores, your budget and the countries you want." },
      { title: "See your matches and the real cost", line: "Find out what a year costs at each match, with official sources." },
      { title: "Ask the advisor", line: "Ask about universities, costs, funding and deadlines." },
    ],
    cta: "Open my plan",
    note: "We help you plan. Each university makes its own admission and funding decisions.",
  },
  api: {
    unauthorized: "Not allowed.",
    notSetUp: "Reminders are not set up on this server.",
    busy: "Reminders are already running. Try again later.",
    failed: "Reminders could not run. Try again later.",
  },
} as const;

/** Sign-in emails sent by Supabase Auth (spec F2). The {{ }} parts are filled in by Supabase. */
export const authEmailText = {
  why: "You get this email because this address was used on TopTierPrep AI. If it was not you, ignore this email. Nothing will change.",
  linkNote: "The link works once and stops working after a short time.",
  confirmation: {
    subject: "Confirm your email for TopTierPrep AI",
    preheader: "One click to confirm your email.",
    heading: "Confirm your email",
    body: "Welcome to TopTierPrep AI. Press the button to confirm that this is your email address:",
    button: "Confirm my email",
  },
  recovery: {
    subject: "Reset your TopTierPrep AI password",
    preheader: "Choose a new password.",
    heading: "Reset your password",
    body: "Someone asked to reset the password for this account. If it was you, press the button and choose a new password:",
    button: "Choose a new password",
    notYou: "If you did not ask for this, ignore this email. Your password stays the same.",
  },
  magicLink: {
    subject: "Your TopTierPrep AI sign-in link",
    preheader: "Sign in with one click.",
    heading: "Sign in to TopTierPrep AI",
    body: "Press the button to sign in as",
    button: "Sign in",
    code: "Or enter this code:",
  },
  // Also the first email of a guest account that signs up: GoTrue sends it as an email change.
  emailChange: {
    subject: "Confirm your email for TopTierPrep AI",
    preheader: "One click to confirm your email address.",
    headingChange: "Confirm your new email",
    headingNew: "Confirm your email",
    bodyChange: "You asked to change the email of your account. Press the button to confirm the change from",
    to: "to",
    bodyNew: "Welcome to TopTierPrep AI. Press the button to confirm the email of your account:",
    button: "Confirm my email",
  },
  invite: {
    subject: "You are invited to TopTierPrep AI",
    preheader: "Accept the invite to create your account.",
    heading: "You are invited",
    body: "You were invited to create an account on TopTierPrep AI. Press the button to accept the invite:",
    button: "Accept the invite",
  },
  reauthentication: {
    subject: "Your TopTierPrep AI confirmation code",
    preheader: "Your one-time code.",
    heading: "Confirm it is you",
    body: "Enter this code in TopTierPrep AI to confirm it is you:",
  },
} as const;
