// Turns ../universities.json (the OnePrep copy) into rows for the private
// staging.oneprep_institutions table, and links each US row to its official
// College Scorecard record. Staging rows are hints for people who check a
// university by hand. They never become public facts (spec 5.4, migration 0003).

import { readFileSync } from "node:fs";
import { nameKey, ONEPREP_FILE, paths, readJson, writeJson, type Dataset } from "./lib";

interface OnePrepInstitution {
  id: string;
  name: string;
  countryCode: string;
  city: string | null;
  region: string | null;
  institutionType: string | null;
  websiteUrl: string | null;
  acceptanceRate: number | null;
  tuitionAmount: number | null;
  tuitionCurrency: string | null;
  data?: {
    costs?: { roomBoard?: number; applicationFee?: number; financialAidPolicies?: { source?: { url?: string } }[] };
    admissions?: {
      deadlines?: Record<string, string>;
      satQuartiles?: { composite?: { p25?: number; p75?: number } };
    };
  };
}

const TYPES: Record<string, string> = {
  public: "public",
  private_nonprofit: "private_nonprofit",
  "private nonprofit": "private_nonprofit",
  "private for-profit": "private_for_profit",
};

function main(): void {
  const file = JSON.parse(readFileSync(ONEPREP_FILE, "utf8")) as { fetchedAt: string; institutions: OnePrepInstitution[] };
  const scorecard = readJson<Dataset>(paths.scorecardOut);
  if (!scorecard) throw new Error("Run scripts/data/scorecard.ts first");

  // Official US records by name + state, and by name + city.
  const byNameRegion = new Map<string, number>();
  const byNameCity = new Map<string, number>();
  for (const u of scorecard.universities) {
    byNameRegion.set(`${nameKey(u.name)}|${u.region}`, u.scorecard_unitid!);
    byNameCity.set(`${nameKey(u.name)}|${(u.city ?? "").toLowerCase()}`, u.scorecard_unitid!);
  }

  let matched = 0;
  const rows = file.institutions.map((i) => {
    let unitId: number | null = null;
    if (i.countryCode === "US") {
      unitId =
        byNameRegion.get(`${nameKey(i.name)}|${i.region}`) ??
        byNameCity.get(`${nameKey(i.name)}|${(i.city ?? "").toLowerCase()}`) ??
        null;
      if (unitId) matched++;
    }
    const composite = i.data?.admissions?.satQuartiles?.composite;
    return {
      oneprep_id: i.id,
      name: i.name,
      country_code: i.countryCode,
      city: i.city,
      region: i.region,
      type: TYPES[(i.institutionType ?? "").toLowerCase()] ?? "unknown",
      website: i.websiteUrl,
      admit_rate: i.acceptanceRate,
      sat_total_p25: composite?.p25 ?? null,
      sat_total_p75: composite?.p75 ?? null,
      tuition_amount: i.tuitionAmount,
      tuition_currency: i.tuitionCurrency,
      room_board: i.data?.costs?.roomBoard ?? null,
      application_fee: i.data?.costs?.applicationFee ?? null,
      deadlines: i.data?.admissions?.deadlines ?? null,
      aid_policy_leads: (i.data?.costs?.financialAidPolicies ?? []).map((p) => p.source?.url).filter(Boolean),
      scorecard_unitid: unitId,
      fetched_at: file.fetchedAt,
      raw: i,
    };
  });

  writeJson(paths.stagingOut, rows);
  const us = rows.filter((r) => r.country_code === "US").length;
  console.log(`Wrote ${paths.stagingOut}`);
  console.log(`  ${rows.length} rows. US: ${us}, linked to official Scorecard data: ${matched}. Other countries: ${rows.length - us}`);
}

main();
