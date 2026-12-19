// Major groups used by the data (scripts/data/lib.ts maps US CIP codes to these) and by the form.
export const MAJOR_GROUPS = [
  { value: "computer_science", label: "Computer science" },
  { value: "engineering", label: "Engineering" },
  { value: "mathematics", label: "Mathematics" },
  { value: "physical_sciences", label: "Physics and chemistry" },
  { value: "biology", label: "Biology" },
  { value: "health", label: "Health and medicine" },
  { value: "business", label: "Business" },
  { value: "social_sciences", label: "Economics and social sciences" },
  { value: "psychology", label: "Psychology" },
  { value: "architecture", label: "Architecture" },
  { value: "arts", label: "Arts and design" },
  { value: "law", label: "Law" },
  { value: "education", label: "Education" },
  { value: "liberal_arts", label: "Liberal arts" },
  { value: "other", label: "Other" },
] as const;

export type MajorGroup = (typeof MAJOR_GROUPS)[number]["value"];
