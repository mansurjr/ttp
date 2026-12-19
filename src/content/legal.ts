// Privacy policy and terms (user decision, 20 Dec 2026: Google needs both links before sign-in with Google can be
// opened to everyone). Plain words, and only what the app really does: keep them in step with the code.

export type LegalSection = { heading: string; paragraphs: string[]; points?: string[] };
export type LegalDoc = { title: string; updated: string; intro: string; sections: LegalSection[] };

const CONTACT = "ztm007uzb@gmail.com";
const UPDATED = "Last updated: 20 December 2026";

export const privacyText: LegalDoc = {
  title: "Privacy policy",
  updated: UPDATED,
  intro:
    "TopTierPrep AI (ttprep.si) helps high school students find universities they can get into and afford. This page explains what we collect, why, and how you can delete it.",
  sections: [
    {
      heading: "What we collect",
      paragraphs: ["We only collect what the app needs to build your plan:"],
      points: [
        "Your account: your email address and, if you give it, your first name. If you sign in with Google, we get your name and email from Google. We never see your Google password.",
        "Your plan: the answers you give in Build my plan, such as your citizenship, where you live, what you want to study, your test scores, your family budget and the countries you want.",
        "Your activity in the app: which pages and universities you open, and your questions to the AI advisor.",
        "Your email choices: which emails you want, and a record of the emails we sent you.",
      ],
    },
    {
      heading: "How we use it",
      paragraphs: [],
      points: [
        "To show your matches, the real cost of each university and your next best move.",
        "To answer your questions in the AI advisor.",
        "To send the emails you choose, such as deadline reminders.",
        "To understand, in total numbers, how the app is used, so we can make it better.",
      ],
    },
    {
      heading: "The AI advisor",
      paragraphs: [
        "When you ask the advisor a question, we send your question and the plan facts it needs to an AI service (through OpenRouter) to write the answer. We never send your name, your email or your school. The numbers in an answer come from our own calculations, not from the AI.",
      ],
    },
    {
      heading: "Who else sees your data",
      paragraphs: [
        "We do not sell your data and we do not show ads. We only use services that run the app for us: the server that hosts TopTierPrep AI, the AI service for the advisor, Google when you sign in with Google, and an email service when we send you email. A small team at TopTierPrep can see accounts to run and support the app.",
      ],
    },
    {
      heading: "Cookies",
      paragraphs: [
        "We use cookies only to keep you signed in and to remember your settings, such as light or dark mode. We do not use advertising cookies.",
      ],
    },
    {
      heading: "Keeping and deleting your data",
      paragraphs: [
        "We keep your data while you have an account. On the Account page you can change your answers, turn emails off, or press \"Delete my account\". Deleting your account removes your account and everything linked to it.",
      ],
    },
    {
      heading: "Students under 16",
      paragraphs: [
        "TopTierPrep AI is made for high school students. If you are under 16, please use it together with a parent or another adult you trust.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [`Questions about your data, or a request to delete it: write to ${CONTACT}.`],
    },
  ],
};

export const termsText: LegalDoc = {
  title: "Terms of use",
  updated: UPDATED,
  intro: "By using TopTierPrep AI (ttprep.si) you agree to these terms. They are short, so please read them.",
  sections: [
    {
      heading: "What TopTierPrep AI is",
      paragraphs: [
        "A free tool that helps you compare universities, see what they would really cost, and plan your next steps. It is a guide, not an application service.",
      ],
    },
    {
      heading: "No promises",
      paragraphs: [
        "We never promise admission or funding. Each university makes its own decisions. A match score shows how well a university fits your answers. It is not your chance of getting in.",
      ],
    },
    {
      heading: "Check the official pages",
      paragraphs: [
        "We take facts from official university pages and update them, but universities change their prices, rules and deadlines. When something is not published, we say \"Not confirmed\". Always check the official page before you apply or pay.",
      ],
    },
    {
      heading: "The AI advisor",
      paragraphs: [
        "The advisor explains your plan in plain words. It can make mistakes, so treat its answers as help, not as advice you must follow. It never writes your essays for you.",
      ],
    },
    {
      heading: "Your account",
      paragraphs: [
        "Give true answers so your plan is useful, keep your password to yourself, and do not use the app to harm others or to break it. We may close accounts that do.",
      ],
    },
    {
      heading: "Changes",
      paragraphs: [
        "We may change the app and these terms. When we change the terms, we update the date at the top of this page.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [`Questions about these terms: write to ${CONTACT}.`],
    },
  ],
};
