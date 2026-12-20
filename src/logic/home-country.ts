// Students who are citizens of the university's own country. Pure: data in, result out.
// The app is open to every country (user decision, 19 Dec 2026), but our checked prices and awards are the ones
// published for international students (HKUST's non-local fee, NYU Abu Dhabi's grants for non-Emiratis, KFUPM's
// international places). For a home student they can be wrong, so they are "Not confirmed" (spec 1.6 rule 2).
import type { AwardCheck } from "./eligibility";

export const HOME_COUNTRY_WARNING = "home_country_prices";

export function isHomeCountryStudent(citizenship: string | null | undefined, universityCountry: string | null | undefined): boolean {
  return !!citizenship && !!universityCountry && citizenship.trim().toUpperCase() === universityCountry.trim().toUpperCase();
}

/**
 * An award check for a home student: an award published for international students may not be open to them,
 * so "Eligible" becomes "Possibly eligible" with "Open to my citizenship: Not confirmed". A closed award or a
 * failed rule stays as it is. Returns a new object.
 */
export function homeCountryAwardCheck(check: AwardCheck): AwardCheck {
  if (check.result === "closed" || check.result === "not_eligible") return check;
  return {
    result: "possibly_eligible",
    openToMyCitizenship: "not_confirmed",
    reasons: [...check.reasons, { code: HOME_COUNTRY_WARNING }],
  };
}
