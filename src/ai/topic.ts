// Fast, conservative off-topic filter for the AI advisor (Layer 2 beside ADVISOR_SYSTEM_PROMPT).
// Only blocks clearly off-topic prompts when no university/admissions intent is present, so genuine
// admissions questions (even short follow-ups or stress check-ins per rule 8) always pass through.

const ADMISSIONS_INTENT =
  /\b(universit(y|ies)|college|school|campus|admit|admission|admissions|apply|applying|application|applications|deadline|deadlines|scholarship|scholarships|grant|grants|funding|financial aid|tuition|fees?|housing|dorm|meal plan|cost|costs|budget|afford|affordable|pay|major|degree|bachelor|undergrad|undergraduate|program|programs|study abroad|studying abroad|sat|act|ielts|toefl|duolingo|det|gpa|ib|a-level|ap exam|score|scores|test|tests|exam|exams|match|matches|ambitious|target|accessible|safety|fit|shortlist|roadmap|plan|task|tasks|essay|personal statement|common app|recommendation|lor|counselor|transcript|diploma|visa|passport|profile|my list|improve|activity|activities|honor|honors|mit|nyu|nyuad|hkust|mbzuai|kfupm|harvard|stanford|oxford|cambridge|early decision|early action|regular decision|waitlist)\b/i;

const CLEARLY_OFF_TOPIC: readonly RegExp[] = [
  // Recipes / cooking
  /\b(recipe for|how (do i|to) (cook|bake|fry|make pasta|make pizza|make plov|make cake)|ingredients for)\b/i,
  // Jokes / creative entertainment
  /\b(tell me a joke|make me laugh|write (a |me a )?(joke|poem|haiku|story|song|rap|novel|fairy tale)|roleplay as|pretend (you are|to be) (a |an )?(?!counselor|advisor|admissions))\b/i,
  // Coding / general software / math homework
  /\b(write (a |me a )?(python|javascript|typescript|java|c\+\+|html|css|sql|bash|php|ruby|rust|go)\b|write (code|a script|a function|a program|a bot)\b|debug (my |this )?code|fix (my |this )?bug|solve (this |the )?(equation|integral|derivative|algebra|calculus|math problem)|fizzbuzz)\b/i,
  // Weather / sports / trivia / entertainment / crypto / stocks / games
  /\b(weather (in|today|tomorrow|forecast)|temperature in|who won (the )?(world cup|match|game|oscars|election)|football score|soccer score|nba score|bitcoin|ethereum|crypto(currency)? price|stock price|(best|good|great|favorite) (movie|tv show|anime|video game|netflix( show)?)|how to beat .* (level|boss)|minecraft|fortnite|roblox|valorant)\b/i,
  // Medical / legal prescriptions
  /\b(diagnose my|prescribe me|what medicine should i take|do i have cancer|is this rash|sue my)\b/i,
];

/** Returns true only when a question is unmistakably outside university admissions. */
export function isClearlyOffTopic(question: string): boolean {
  const text = question.trim();
  if (!text) return false;
  if (ADMISSIONS_INTENT.test(text)) return false;
  return CLEARLY_OFF_TOPIC.some((pattern) => pattern.test(text));
}
