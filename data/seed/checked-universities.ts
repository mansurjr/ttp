// Hand-checked universities (spec 5.1, 5.4, 5.6). These are the only universities
// used by Matches, FutureProof, Next Best Move and the advisor (data_tier = 'checked').
//
// Rules for editing (spec 5.4):
// - Only official pages. Copy the fact, the link, the academic year and the date.
// - Older year → status 'last_cycle'. Not found in 10 minutes → leave it out (it shows "Not confirmed").
// - A second person opens the link and confirms the price and the deadline. Until then,
//   checkedBy ends with "(needs second check)".

import type { SourceStatus } from "../../scripts/data/lib";

export interface CheckedSource {
  url: string;
  title: string;
  year: string | null;
  status: SourceStatus;
  checkedOn: string;
  checkedBy: string;
  note?: string;
}

type Policy = "required" | "recommended" | "optional" | "not_used" | "unknown";

export interface CheckedUniversity {
  slug: string;
  name: string;
  countryCode: string;
  country: string;
  city: string;
  type: "public" | "private_nonprofit" | "private_for_profit" | "unknown";
  website: string;
  admissionsUrl: string;
  scorecardUnitId?: number;
  admitRate?: { value: number; source: string };
  programs: { name: string; majorGroup: string; source: string }[];
  requirements: { type: string; policy: Policy; minimum?: number; rangeLow?: number; rangeHigh?: number; rule?: Record<string, unknown>; source: string }[];
  deadlines: { entryYear: number; round: string; kind: "application" | "aid" | "opens"; date: string; yearConfirmed?: boolean; time?: string; timezone?: string; source: string }[];
  costs: { category: string; min: number; max?: number; currency: string; year: string | null; frequency?: "once" | "monthly" | "semester" | "yearly"; appliesToYears?: number[]; mandatory?: boolean; note?: string; source: string }[];
  scholarships: {
    key: string;
    name: string;
    type: string;
    covers: string[];
    amountKind?: "fixed" | "full_tuition" | "full_need";
    amountMax?: number;
    currency?: string;
    renewal: "one_time" | "renewable" | "conditional" | "unknown";
    renewalConditions?: string;
    combine?: "can" | "cannot" | "limit" | "unknown";
    combineLimit?: number;
    certainty: "policy" | "competitive" | "unclear";
    citizenship: "all" | "listed" | "not_confirmed";
    rules?: Record<string, unknown>;
    deadline?: string;
    applicationNeeded?: boolean;
    source: string;
  }[];
  parts: { part: string; status: "required" | "recommended" | "optional" | "not_stated"; count?: number; limit?: number; unit?: "words" | "characters"; topics?: string[]; source: string }[];
}

const SPEC = "team, spec v4.0";
const AGENT = "automated check (needs second check)";

export const SOURCES: Record<string, CheckedSource> = {
  mit_deadlines: { url: "https://mitadmissions.org/apply/firstyear/deadlines-requirements/", title: "MIT first-year deadlines and requirements", year: "2026-27", status: "verified", checkedOn: "2026-12-17", checkedBy: SPEC },
  mit_cost: { url: "https://sfs.mit.edu/undergraduate-students/the-cost-of-attendance/coa/", title: "MIT cost of attendance", year: "2026-27", status: "verified", checkedOn: "2026-12-17", checkedBy: SPEC },
  mit_aid_dates: { url: "https://sfs.mit.edu/undergraduate-students/apply-for-aid/deadlines-process/", title: "MIT financial aid deadlines", year: "2026-27", status: "verified", checkedOn: "2026-12-17", checkedBy: SPEC },
  mit_affordable: { url: "https://sfs.mit.edu/undergraduate-students/the-cost-of-attendance/making-mit-affordable/", title: "Making MIT affordable", year: "2025-26", status: "last_cycle", checkedOn: "2026-12-19", checkedBy: AGENT, note: "\"need blind and full need for all of our undergraduate students, domestic and international\"" },
  mit_facts: { url: "https://facts.mit.edu/undergraduate-admissions/", title: "MIT Facts: undergraduate admissions", year: "Class of 2029 (Fall 2025)", status: "last_cycle", checkedOn: "2026-12-19", checkedBy: AGENT, note: "1,334 offers of 29,281 applicants (4.6%). Same numbers in MIT's Common Data Set 2025-26" },
  mit_essays: { url: "https://mitadmissions.org/apply/firstyear/essays-activities-academics/", title: "MIT essays, activities and academics", year: "2026-27", status: "verified", checkedOn: "2026-12-18", checkedBy: SPEC },

  nyuad_dates: { url: "https://nyuad.nyu.edu/en/apply/undergraduate/apply/key-dates-and-deadlines.html", title: "NYU Abu Dhabi key dates and deadlines", year: null, status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT, note: "The page shows day and month only. Year inferred from the 2027-28 cost page and the 12/7/26 CSS Profile notice" },
  nyuad_cost: { url: "https://nyuad.nyu.edu/en/apply/undergraduate/scholarships-and-financial-aid/cost-of-attendance.html", title: "NYU Abu Dhabi cost of attendance", year: "2027-28", status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT, note: "Estimated Cost of Attendance in 2027-2028: total $93,410" },
  nyuad_aid: { url: "https://nyuad.nyu.edu/en/apply/undergraduate/scholarships-and-financial-aid/apply-for-financial-aid.html", title: "NYU Abu Dhabi: apply for financial aid", year: "2027-28", status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT, note: "\"accepts applications for financial aid from all students, regardless of citizenship\". All grants for non-Emiratis are need-based. Full-need coverage is NOT stated" },
  nyuad_apply: { url: "https://nyuad.nyu.edu/en/apply/undergraduate/apply.html", title: "NYU Abu Dhabi: how to apply", year: "2027-28", status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT, note: "\"test-optional through the 2027-2028 application cycle\"" },
  nyuad_essay: { url: "https://meet.nyu.edu/advice/application-tips/your-guide-to-the-nyu-supplemental-essay/", title: "NYU supplemental essay guide", year: "2026-27", status: "verified", checkedOn: "2026-12-18", checkedBy: SPEC },
  common_app_limits: { url: "https://www.commonapp.org/", title: "Common App personal essay limit", year: "2026-27", status: "unverified", checkedOn: "2026-12-18", checkedBy: SPEC, note: "250 to 650 words, from other sources (spec 5.6). Check the limit in the application" },
  nyuad_home: { url: "https://nyuad.nyu.edu/", title: "NYU Abu Dhabi", year: null, status: "not_confirmed", checkedOn: "2026-12-19", checkedBy: "script", note: "Program list not checked yet" },

  mbzuai_admission: { url: "https://mbzuai.ac.ae/study/ug-admission-process/", title: "MBZUAI undergraduate admission process", year: "2027", status: "verified", checkedOn: "2026-12-17", checkedBy: SPEC, note: "On 19 Dec the site returned HTTP 403 to automatic checks. Open it in a browser to re-check" },

  hkust_fees: { url: "https://join.hkust.edu.hk/fees", title: "HKUST fees", year: "2027-28", status: "verified", checkedOn: "2026-12-18", checkedBy: SPEC },
  hkust_fees_2026: { url: "https://join.hkust.edu.hk/fees", title: "HKUST fees: hall and personal costs", year: "2026-27", status: "last_cycle", checkedOn: "2026-12-18", checkedBy: SPEC, note: "Hall rates and personal expenses are 2026 rates. The 2027-28 rates are not published yet" },
  hkust_dates: { url: "https://join.hkust.edu.hk/admissions/international-qualifications-requirements/application-procedures", title: "HKUST application procedures (international qualifications)", year: "2027 intake", status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT },
  hkust_requirements: { url: "https://join.hkust.edu.hk/admissions/international-qualifications", title: "HKUST international qualifications", year: "2027 intake", status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT, note: "English requirement applies; the minimum IELTS/TOEFL scores did not load (dynamic tabs)" },
  hkust_scholarships: { url: "https://sfao.hkust.edu.hk/page.php?i=27", title: "HKUST scholarships for non-local students", year: "2027-28", status: "verified", checkedOn: "2026-12-18", checkedBy: SPEC },
  hkust_apply: { url: "https://join.hkust.edu.hk/node/7", title: "HKUST how to apply", year: "2027 intake", status: "verified", checkedOn: "2026-12-18", checkedBy: SPEC },
  hkust_home: { url: "https://join.hkust.edu.hk/", title: "HKUST admissions", year: null, status: "not_confirmed", checkedOn: "2026-12-19", checkedBy: "script", note: "Program list not checked yet" },

  kfupm_sat: { url: "https://apply.kfupm.edu.sa/undergraduate-sat-admission/", title: "KFUPM undergraduate SAT track", year: "2027", status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT },
  kfupm_fees: { url: "https://kfupm.edu.sa/study/international-students/fees-and-scholarships", title: "KFUPM fees and scholarships (international)", year: null, status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT, note: "Benefits \"may include\" housing, books, stipend, medical. The FAQ says housing costs \"a nominal amount\": conflict" },
  kfupm_international: { url: "https://kfupm.edu.sa/study/international-students/apply-as-an-international-student", title: "KFUPM: apply as an international student", year: null, status: "verified", checkedOn: "2026-12-19", checkedBy: AGENT, note: "Says current or previous year; the SAT page says current or previous two years: conflict" },
  kfupm_faq: { url: "https://apply.kfupm.edu.sa/frequently-asked-questions/", title: "KFUPM admission FAQ", year: null, status: "not_confirmed", checkedOn: "2026-12-19", checkedBy: AGENT, note: "STEP 60 or equivalent TOEFL/IELTS. Written for the Qudrat/Tahsili tracks, not the SAT track. No IELTS/TOEFL number" },
  kfupm_home: { url: "https://kfupm.edu.sa/", title: "KFUPM", year: null, status: "not_confirmed", checkedOn: "2026-12-19", checkedBy: "script", note: "Program list not checked yet" },
};

export const CHECKED_UNIVERSITIES: CheckedUniversity[] = [
  {
    slug: "massachusetts-institute-of-technology",
    name: "Massachusetts Institute of Technology",
    countryCode: "US", country: "United States", city: "Cambridge", type: "private_nonprofit",
    website: "https://www.mit.edu/", admissionsUrl: "https://mitadmissions.org/",
    scorecardUnitId: 166683,
    admitRate: { value: 0.046, source: "mit_facts" },
    programs: [], // the Bachelor's programs come from College Scorecard
    // SAT "required" and its middle 50% range come from College Scorecard. MIT also asks that
    // the SAT is taken before 31 December (mit_deadlines); add it here when the matching uses test dates.
    requirements: [],
    deadlines: [
      { entryYear: 2027, round: "regular", kind: "application", date: "2027-01-04", source: "mit_deadlines" },
      { entryYear: 2027, round: "regular", kind: "aid", date: "2027-02-15", source: "mit_aid_dates" },
    ],
    costs: [
      { category: "tuition", min: 66720, currency: "USD", year: "2026-27", source: "mit_cost" },
      { category: "other", min: 26040, currency: "USD", year: "2026-27", note: "Rest of MIT's 2026-27 cost of attendance ($92,760 in total): housing, food, books, personal", source: "mit_cost" },
    ],
    scholarships: [
      { key: "mit_need", name: "MIT need-based financial aid", type: "need_based", covers: ["tuition", "housing", "food", "books", "personal"], amountKind: "full_need", renewal: "unknown", certainty: "policy", citizenship: "all", applicationNeeded: true, source: "mit_affordable" },
    ],
    parts: [
      { part: "short_answers", status: "required", source: "mit_essays" },
      { part: "recommendation", status: "required", count: 2, source: "mit_deadlines" },
      { part: "portfolio", status: "optional", source: "mit_essays" },
    ],
  },
  {
    slug: "nyu-abu-dhabi",
    name: "NYU Abu Dhabi",
    countryCode: "AE", country: "United Arab Emirates", city: "Abu Dhabi", type: "private_nonprofit",
    website: "https://nyuad.nyu.edu/", admissionsUrl: "https://nyuad.nyu.edu/en/apply/undergraduate.html",
    programs: [{ name: "Computer Science", majorGroup: "computer_science", source: "nyuad_home" }],
    requirements: [{ type: "sat_total", policy: "optional", source: "nyuad_apply" }],
    deadlines: [
      { entryYear: 2027, round: "early_decision_2", kind: "application", date: "2027-01-01", yearConfirmed: false, time: "23:59", timezone: "America/New_York", source: "nyuad_dates" },
      { entryYear: 2027, round: "regular", kind: "application", date: "2027-01-05", yearConfirmed: false, time: "23:59", timezone: "America/New_York", source: "nyuad_dates" },
      { entryYear: 2027, round: "early_decision_2", kind: "aid", date: "2027-01-10", yearConfirmed: false, time: "23:59", timezone: "America/New_York", source: "nyuad_dates" },
      { entryYear: 2027, round: "regular", kind: "aid", date: "2027-02-01", yearConfirmed: false, time: "23:59", timezone: "America/New_York", source: "nyuad_dates" },
    ],
    costs: [
      { category: "tuition", min: 71662, currency: "USD", year: "2027-28", source: "nyuad_cost" },
      { category: "housing", min: 6000, currency: "USD", year: "2027-28", source: "nyuad_cost" },
      { category: "food", min: 5800, currency: "USD", year: "2027-28", source: "nyuad_cost" },
      { category: "other", min: 9948, currency: "USD", year: "2027-28", note: "Rest of the 2027-28 cost of attendance ($93,410 in total)", source: "nyuad_cost" },
    ],
    scholarships: [
      // Certainty 'competitive' matches the money score in spec 5.2 (52): full-need coverage is not stated.
      { key: "nyuad_need", name: "NYU Abu Dhabi need-based financial aid", type: "need_based", covers: [], renewal: "unknown", certainty: "competitive", citizenship: "all", applicationNeeded: true, source: "nyuad_aid" },
    ],
    parts: [
      { part: "personal_statement", status: "required", limit: 650, unit: "words", source: "common_app_limits" },
      { part: "supplemental", status: "optional", limit: 250, unit: "words", source: "nyuad_essay" },
    ],
  },
  {
    slug: "mbzuai",
    name: "Mohamed bin Zayed University of Artificial Intelligence (MBZUAI)",
    countryCode: "AE", country: "United Arab Emirates", city: "Abu Dhabi", type: "public",
    website: "https://mbzuai.ac.ae/", admissionsUrl: "https://mbzuai.ac.ae/study/ug-admission-process/",
    programs: [{ name: "BSc in Artificial Intelligence", majorGroup: "computer_science", source: "mbzuai_admission" }],
    requirements: [
      { type: "ielts", policy: "required", minimum: 6.5, source: "mbzuai_admission" },
      { type: "toefl_ibt_legacy", policy: "required", minimum: 90, source: "mbzuai_admission" },
      { type: "toefl_ibt_2026", policy: "required", minimum: 4.5, source: "mbzuai_admission" },
      { type: "own_exam", policy: "required", rule: { name: "Online entry exam" }, source: "mbzuai_admission" },
    ],
    deadlines: [
      { entryYear: 2027, round: "regular", kind: "application", date: "2027-02-01", time: "17:00", timezone: "Asia/Dubai", source: "mbzuai_admission" },
    ],
    costs: [
      { category: "tuition", min: 45000, currency: "USD", year: null, source: "mbzuai_admission" },
      // Living costs: not published on the checked page (Not confirmed).
    ],
    scholarships: [
      { key: "mbzuai_scholarship", name: "MBZUAI undergraduate scholarship", type: "partial", covers: ["tuition", "housing", "food", "stipend"], amountKind: "full_tuition", renewal: "unknown", certainty: "competitive", citizenship: "not_confirmed", rules: { note: "Covers up to 100% of tuition and living" }, source: "mbzuai_admission" },
    ],
    parts: [
      { part: "personal_statement", status: "required", topics: ["passion for AI", "effect on society", "career plans"], source: "mbzuai_admission" },
      { part: "resume", status: "required", source: "mbzuai_admission" },
      { part: "achievements", status: "required", source: "mbzuai_admission" },
      { part: "portfolio", status: "recommended", source: "mbzuai_admission" },
      { part: "video", status: "recommended", source: "mbzuai_admission" },
      { part: "exam", status: "required", source: "mbzuai_admission" },
      { part: "recommendation", status: "recommended", count: 2, source: "mbzuai_admission" },
    ],
  },
  {
    slug: "hkust",
    name: "The Hong Kong University of Science and Technology (HKUST)",
    countryCode: "HK", country: "Hong Kong", city: "Hong Kong", type: "public",
    website: "https://hkust.edu.hk/", admissionsUrl: "https://join.hkust.edu.hk/",
    programs: [{ name: "Computer Science", majorGroup: "computer_science", source: "hkust_home" }],
    requirements: [
      { type: "ielts", policy: "required", source: "hkust_requirements" }, // minimum not confirmed
    ],
    deadlines: [
      { entryYear: 2027, round: "opens", kind: "opens", date: "2026-10-02", source: "hkust_dates" },
      { entryYear: 2027, round: "priority", kind: "application", date: "2026-11-25", source: "hkust_dates" },
      { entryYear: 2027, round: "rolling_final", kind: "application", date: "2027-06-30", source: "hkust_dates" },
    ],
    costs: [
      { category: "tuition", min: 260000, currency: "HKD", year: "2027-28", source: "hkust_fees" },
      { category: "housing", min: 21000, max: 51000, currency: "HKD", year: "2026-27", appliesToYears: [1], note: "University hall, first year (2026 rates)", source: "hkust_fees_2026" },
      { category: "housing", min: 4500, max: 18000, currency: "HKD", year: "2026-27", frequency: "monthly", appliesToYears: [2, 3, 4], note: "Off-campus estimate for later years", source: "hkust_fees_2026" },
      { category: "personal", min: 65000, currency: "HKD", year: "2026-27", note: "Personal expenses, about", source: "hkust_fees_2026" },
      { category: "application_fee", min: 600, currency: "HKD", year: "2027 intake", frequency: "once", source: "hkust_fees" },
    ],
    scholarships: [
      // Certainty 'competitive' matches the money score in spec 5.2 (41). The nationality list is not confirmed.
      { key: "hkust_global_learners", name: "Global Learners Scholarship", type: "full_tuition", covers: ["tuition"], amountKind: "full_tuition", renewal: "conditional", renewalConditions: "Satisfactory academic performance, for the normal length of study", combine: "limit", combineLimit: 325000, currency: "HKD", certainty: "competitive", citizenship: "not_confirmed", applicationNeeded: false, rules: { note: "For underrepresented nationalities. Combined total limited to full tuition + HKD 65,000 a year" }, source: "hkust_scholarships" },
      { key: "hkust_future_leaders", name: "Future Leaders Award", type: "need_based", covers: ["tuition", "stipend"], amountKind: "full_tuition", renewal: "conditional", renewalConditions: "Only for exceptional financial need", certainty: "competitive", citizenship: "not_confirmed", deadline: "2026-12-02", applicationNeeded: true, source: "hkust_scholarships" },
      { key: "hkust_beyond_academic", name: "Beyond Academic Admissions Scholarship", type: "partial", covers: ["tuition"], amountKind: "fixed", amountMax: 50000, currency: "HKD", renewal: "one_time", certainty: "competitive", citizenship: "not_confirmed", deadline: "2026-11-25", applicationNeeded: true, source: "hkust_scholarships" },
    ],
    parts: [
      { part: "personal_statement", status: "required", source: "hkust_apply" },
      { part: "achievements", status: "optional", source: "hkust_apply" },
      { part: "recommendation", status: "required", count: 1, source: "hkust_apply" },
    ],
  },
  {
    slug: "kfupm",
    name: "King Fahd University of Petroleum and Minerals (KFUPM)",
    countryCode: "SA", country: "Saudi Arabia", city: "Dhahran", type: "public",
    website: "https://kfupm.edu.sa/", admissionsUrl: "https://apply.kfupm.edu.sa/",
    programs: [{ name: "Computer Science", majorGroup: "computer_science", source: "kfupm_home" }],
    requirements: [
      { type: "sat_total", policy: "required", minimum: 1350, source: "kfupm_sat" },
      { type: "own_exam", policy: "required", rule: { name: "KFUPM Mathematics test" }, source: "kfupm_sat" },
      { type: "graduation_window", policy: "required", rule: { graduated_within_years: 2, conflict: "kfupm_international says 1 year" }, source: "kfupm_sat" },
      { type: "step", policy: "unknown", minimum: 60, source: "kfupm_faq" },
    ],
    deadlines: [
      { entryYear: 2027, round: "sat_track", kind: "opens", date: "2027-02-01", source: "kfupm_sat" },
      { entryYear: 2027, round: "sat_track", kind: "application", date: "2027-02-11", source: "kfupm_sat" },
    ],
    costs: [], // Tuition is waived (see the scholarship). Other costs: not confirmed.
    scholarships: [
      { key: "kfupm_international", name: "KFUPM international undergraduate scholarship", type: "tuition_waiver", covers: ["tuition"], amountKind: "full_tuition", renewal: "unknown", certainty: "policy", citizenship: "all", rules: { must_live_outside: "SA", may_also_include: ["housing", "books", "stipend", "medical"] }, applicationNeeded: false, source: "kfupm_fees" },
    ],
    parts: [
      { part: "personal_statement", status: "required", topics: ["academic goals", "contribution to the community"], source: "kfupm_sat" },
      { part: "recommendation", status: "required", count: 1, source: "kfupm_sat" },
      { part: "exam", status: "required", source: "kfupm_sat" },
    ],
  },
];
