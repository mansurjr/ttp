// Hand-written saved answers for the demo student (spec 6.7, 9.1). Shown only when the AI is down, and always
// labelled "Saved example": never as a live answer. No prices, dates or percentages: the app draws those on the
// cards from the database, exactly like a live answer (spec 6.2).
import type { ProfileReport } from "./checks";

export const SAVED_ADVISOR_EXAMPLE = {
  question: "Which universities can I really afford?",
  message: [
    "Your family budget is small compared with the yearly costs. So funding decides which universities you can really afford.",
    "- MIT: its need-based aid is a published policy. The university decides what your family pays. It is Ambitious, so do not rely on it alone.",
    "- NYU Abu Dhabi: within reach only if you win a competitive aid award.",
    "- MBZUAI: the scholarship is competitive, and the living costs are not confirmed yet.",
    "- HKUST: a gap remains even with the best funding.",
    "Nothing is awarded yet. See the cards below for the real numbers.",
  ].join("\n"),
  /** Slugs, not IDs: the route turns them into cards for this student from the database. */
  universitySlugs: ["massachusetts-institute-of-technology", "nyu-abu-dhabi", "mbzuai", "hkust"],
  warnings: ["Early Decision is usually a binding promise to attend. If you need funding, compare aid offers before you choose a binding round."],
  followUps: ["Why is MIT Ambitious?", "What should I improve first?", "Create my application roadmap."],
} as const;

/** The demo student's report (spec F8). Every point is based on a field the demo student filled in. */
export const SAVED_REPORT_EXAMPLE: ProfileReport = {
  summary: "You are a strong computer science student from Uzbekistan with high SAT and IELTS scores. Your family needs nearly full funding, so money shapes your list more than grades.",
  strengths: [
    { text: "Your SAT and IELTS scores are already taken, so universities can see real results.", based_on: "sat", type: "fact" },
    { text: "Your IELTS score is high enough for English-taught programs in all your countries.", based_on: "ielts", type: "opinion" },
    { text: "Your GPA is near the top of your school scale.", based_on: "gpa", type: "fact" },
    { text: "You chose one clear major, which makes your story easier to follow.", based_on: "major", type: "opinion" },
  ],
  improvements: [
    { text: "You need nearly full funding, so add universities where aid is a published policy, not only a competition.", based_on: "funding_need", type: "opinion" },
    { text: "Three countries is a good start. One more country with strong aid could open more options.", based_on: "wanted_countries", type: "opinion" },
  ],
  money_note: "Your family budget is small compared with the yearly costs, so funding matters more than anything else. Look first at universities where aid is a published policy.",
  missing_information: ["Your activities"],
  next_steps: [
    "Add your activities, so your report can talk about them.",
    "Open the Cost X-Ray of each Match to see what your family would really pay.",
    "Check Next Best Move for the one change that opens the most options.",
  ],
};
