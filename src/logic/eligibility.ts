// Funding check (spec F7). Pure code.
// Eligible to apply: all published rules are met. Possibly eligible: no rule fails, but one is unknown.
// Not eligible: a published rule fails. Closed: the deadline has passed.
import type { StudentProfile } from "./matching";

export interface AwardFacts {
  citizenshipRule: "all" | "listed" | "not_confirmed";
  eligibleCitizenships: string[] | null;
  rules: Record<string, unknown> | null;
  deadline: string | null;
}

type Reason = { code: string; [key: string]: unknown };

export interface AwardCheck {
  result: "eligible" | "possibly_eligible" | "not_eligible" | "closed";
  openToMyCitizenship: "yes" | "no" | "not_confirmed";
  reasons: Reason[];
}

export function checkAward(student: StudentProfile, award: AwardFacts, today: string): AwardCheck {
  const failed: Reason[] = [];
  const unknown: Reason[] = [];
  const rules = award.rules ?? {};

  let openToMyCitizenship: AwardCheck["openToMyCitizenship"] =
    award.citizenshipRule === "all" ? "yes"
      : award.citizenshipRule === "listed" ? ((award.eligibleCitizenships ?? []).includes(student.citizenship) ? "yes" : "no")
        : "not_confirmed";
  if (openToMyCitizenship === "no") failed.push({ code: "citizenship_not_listed" });

  const excluded = rules.excluded_citizenships;
  if (Array.isArray(excluded) && excluded.includes(student.citizenship)) {
    openToMyCitizenship = "no";
    failed.push({ code: "citizenship_excluded" });
  }

  const mustLiveOutside = rules.must_live_outside;
  if (typeof mustLiveOutside === "string") {
    if (student.residenceCountry == null) unknown.push({ code: "residence_unknown" });
    else if (student.residenceCountry === mustLiveOutside) failed.push({ code: "residence", mustLiveOutside });
  }

  const maxAge = rules.max_age;
  if (typeof maxAge === "number") {
    if (student.birthYear == null) unknown.push({ code: "age_unknown" });
    else if (student.entryYear - student.birthYear > maxAge) failed.push({ code: "age", maxAge });
  }

  const window = rules.graduated_within_years;
  if (typeof window === "number") {
    if (student.graduationYear == null) unknown.push({ code: "graduation_year_unknown" });
    else if (student.entryYear - student.graduationYear > window) failed.push({ code: "graduation_window", allowedYears: window });
  }

  // The deadline day itself is still open.
  if (award.deadline && award.deadline < today) return { result: "closed", openToMyCitizenship, reasons: [{ code: "deadline_passed", deadline: award.deadline }] };
  if (failed.length) return { result: "not_eligible", openToMyCitizenship, reasons: failed };
  if (unknown.length || openToMyCitizenship === "not_confirmed") return { result: "possibly_eligible", openToMyCitizenship, reasons: unknown };
  return { result: "eligible", openToMyCitizenship, reasons: [] };
}

const LIVING_COVERS = ["housing", "food", "stipend"];

/** Never "full ride" (or "fully funded") when the award does not pay for living (spec F7). */
export function fundingTypeLabel(award: { type: string | null; covers: string[] }): string | null {
  if (award.type !== "full_ride") return award.type;
  const paysLiving = award.covers.some((c) => LIVING_COVERS.includes(c));
  if (award.covers.includes("tuition") && paysLiving) return "full_ride";
  return award.covers.includes("tuition") ? "full_tuition" : "partial";
}
