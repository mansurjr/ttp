// Matching step 1: blockers (spec 4.1). Pure code.
// Not a Fit = cannot be fixed this year. Not Yet = can be fixed (with a score target).
// An unknown rule is never a failure: it becomes a "Not confirmed" warning (spec 1.6, rule 2).

export interface StudentProfile {
  citizenship: string;
  residenceCountry: string | null;
  birthYear: number | null;
  graduationYear: number | null;
  entryYear: number;
  diplomaType: "national" | "a_level" | "ib" | "ap" | "other" | null;
  majorGroup: string | null;
  /** Only tests the student has taken. "Not taken yet" is a missing key, never 0 (spec F3). */
  tests: { sat?: number; ielts?: number; toefl?: { score: number; scale: "1-6" | "0-120" }; duolingo?: number };
  wantedCountries: string[];
  avoidedCountries: string[];
  fundingNeed: "none" | "partial" | "nearly_full";
}

export interface RequirementFacts {
  type: string;
  policy: "required" | "recommended" | "considered" | "optional" | "not_used" | "unknown";
  minimum?: number | null;
  rangeLow?: number | null;
  rangeHigh?: number | null;
  acceptedDiplomas?: string[] | null;
  rule?: Record<string, unknown> | null;
}

export interface ProgramFacts {
  countryCode: string;
  degreeLevel: string;
  majorGroup: string | null;
  requirements: RequirementFacts[];
  applicationDeadlines: { entryYear: number; date: string }[];
  /** Citizenships accepted for admission. Missing = no published limit. */
  acceptedCitizenships?: string[];
}

export type Blocker = { code: string; [key: string]: unknown };
export type Warning = { code: string; [key: string]: unknown };

export interface Classification {
  list: "match" | "not_yet" | "not_fit" | "not_chosen";
  blockers: Blocker[];
  warnings: Warning[];
}

const ENGLISH_TESTS = ["ielts", "toefl_ibt_2026", "toefl_ibt_legacy", "duolingo"] as const;

/** The student's score on the same test and scale as the requirement, or undefined. */
function englishScoreFor(student: StudentProfile, type: string): number | undefined {
  const t = student.tests;
  if (type === "ielts") return t.ielts;
  if (type === "toefl_ibt_2026") return t.toefl?.scale === "1-6" ? t.toefl.score : undefined;
  if (type === "toefl_ibt_legacy") return t.toefl?.scale === "0-120" ? t.toefl.score : undefined;
  if (type === "duolingo") return t.duolingo;
  return undefined;
}

function hasAnyEnglishTest(student: StudentProfile): boolean {
  const t = student.tests;
  return t.ielts != null || t.toefl != null || t.duolingo != null;
}

export function classifyProgram(student: StudentProfile, program: ProgramFacts, today: string): Classification {
  const notFit: Blocker[] = [];
  const notYet: Blocker[] = [];
  const warnings: Warning[] = [];
  const required = (type: string) => program.requirements.find((r) => r.type === type);

  // ---- Not a Fit ----
  if (program.degreeLevel !== "bachelor") notFit.push({ code: "no_bachelor_program" });
  if (student.avoidedCountries.includes(program.countryCode)) notFit.push({ code: "country_avoided" });
  if (program.acceptedCitizenships && !program.acceptedCitizenships.includes(student.citizenship)) {
    notFit.push({ code: "citizenship_not_accepted" });
  }

  const deadlines = program.applicationDeadlines.filter((d) => d.entryYear === student.entryYear).map((d) => d.date).sort();
  if (!deadlines.length) warnings.push({ code: "deadline_not_confirmed" });
  else if (deadlines[deadlines.length - 1] < today) notFit.push({ code: "deadline_passed", lastDeadline: deadlines[deadlines.length - 1] });

  const window = required("graduation_window")?.rule?.graduated_within_years;
  if (typeof window === "number") {
    if (student.graduationYear == null) warnings.push({ code: "graduation_year_unknown" });
    else if (student.entryYear - student.graduationYear > window) notFit.push({ code: "graduation_window", allowedYears: window });
  }

  const maxAge = required("age")?.rule?.max_age;
  if (typeof maxAge === "number") {
    if (student.birthYear == null) warnings.push({ code: "age_unknown" });
    else if (student.entryYear - student.birthYear > maxAge) notFit.push({ code: "age", maxAge });
  }

  // ---- Not Yet ----
  const sat = required("sat_total");
  if (sat?.policy === "required") {
    const target = sat.minimum ?? undefined;
    if (student.tests.sat == null) notYet.push(target != null ? { code: "sat_missing", target } : { code: "sat_missing" });
    else if (target != null && student.tests.sat < target) notYet.push({ code: "sat_below_minimum", have: student.tests.sat, target });
  } else if (sat?.policy === "unknown" && student.tests.sat == null) {
    warnings.push({ code: "sat_policy_not_confirmed" });
  }

  const english = program.requirements.filter((r) => (ENGLISH_TESTS as readonly string[]).includes(r.type) && r.policy === "required");
  if (english.length) {
    const comparable = english.filter((r) => englishScoreFor(student, r.type) != null);
    const withMinimum = comparable.filter((r) => r.minimum != null);
    if (!hasAnyEnglishTest(student)) {
      const ielts = english.find((r) => r.type === "ielts" && r.minimum != null);
      notYet.push(ielts ? { code: "english_missing", test: "ielts", target: ielts.minimum } : { code: "english_missing" });
    } else if (!comparable.length) {
      warnings.push({ code: "english_scale_not_comparable" }); // no published minimum for the student's test
    } else if (!withMinimum.length) {
      warnings.push({ code: "english_minimum_not_confirmed" });
    } else if (!withMinimum.some((r) => englishScoreFor(student, r.type)! >= r.minimum!)) {
      const first = withMinimum[0];
      notYet.push({ code: "english_below_minimum", test: first.type, have: englishScoreFor(student, first.type), target: first.minimum });
    }
  }

  const diploma = required("diploma");
  if (diploma?.acceptedDiplomas?.length) {
    if (student.diplomaType == null) warnings.push({ code: "diploma_unknown" });
    else if (!diploma.acceptedDiplomas.includes(student.diplomaType)) notYet.push({ code: "diploma_not_accepted", accepted: diploma.acceptedDiplomas });
  }

  // ---- Result ----
  // A country the student did not choose (and did not avoid) stays out of all three lists, even when
  // something else blocks it. The Opportunity Engine tests it as a "new country" path (spec 4.1, 2.4).
  const avoided = notFit.some((b) => b.code === "country_avoided");
  if (!avoided && student.wantedCountries.length && !student.wantedCountries.includes(program.countryCode)) {
    return { list: "not_chosen", blockers: [...notFit, ...notYet], warnings };
  }
  if (notFit.length) return { list: "not_fit", blockers: notFit, warnings };
  return { list: notYet.length ? "not_yet" : "match", blockers: notYet, warnings };
}
