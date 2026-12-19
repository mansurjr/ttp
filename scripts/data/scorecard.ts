// Loads official US data from the College Scorecard bulk files (US Department of Education).
// Download: https://collegescorecard.ed.gov/data/ → "Most Recent Institution-Level Data" and
// "Most Recent Field of Study Data". Unzip into ../data/raw/.
//
// Year labels were checked against the year-keyed Scorecard API for MIT on 19 Dec 2026:
// costs in this file = 2025-26, admissions = Fall 2024 entrants (2024-25 collection).
// For students starting in 2027 these are "Last cycle" facts (spec F4).

import { createReadStream, existsSync } from "node:fs";
import { parse } from "csv-parse";
import {
  emptyDataset, majorGroupFromCip, num, paths, slugify, stableId, today, writeJson,
  type Dataset, type RequirementRow, type SourceRow, type UniversityRow,
} from "./lib";

const COST_YEAR = "2025-26";
const ADMISSIONS_YEAR = "2024-25";
const PUBLISHER = "US Department of Education (College Scorecard)";

// IPEDS ADMCON7, "Admission test scores".
const TEST_POLICY: Record<string, RequirementRow["policy"]> = {
  "1": "required",
  "2": "recommended",
  "3": "not_used",
  "4": "unknown",
  "5": "optional", // "considered but not required" = test-optional
};

const CONTROL: Record<string, UniversityRow["type"]> = {
  "1": "public",
  "2": "private_nonprofit",
  "3": "private_for_profit",
};

function url(value: string | undefined): string | null {
  if (!value || value === "NULL") return null;
  return /^https?:\/\//.test(value) ? value : `https://${value}`;
}

async function* rows(file: string): AsyncGenerator<Record<string, string>> {
  const parser = createReadStream(file).pipe(parse({ columns: true, bom: true, relax_quotes: true }));
  for await (const row of parser) yield row as Record<string, string>;
}

async function bachelorPrograms(): Promise<Map<string, { cip: string; name: string }[]>> {
  const byUnit = new Map<string, { cip: string; name: string }[]>();
  for await (const row of rows(paths.scorecardFieldsOfStudy)) {
    if (row.CREDLEV !== "3") continue; // 3 = Bachelor's degree
    const list = byUnit.get(row.UNITID) ?? [];
    if (!list.some((p) => p.cip === row.CIPCODE)) {
      list.push({ cip: row.CIPCODE, name: row.CIPDESC.replace(/\.$/, "") });
    }
    byUnit.set(row.UNITID, list);
  }
  return byUnit;
}

async function main(): Promise<void> {
  for (const file of [paths.scorecardInstitutions, paths.scorecardFieldsOfStudy]) {
    if (!existsSync(file)) throw new Error(`Missing ${file}. Download it from https://collegescorecard.ed.gov/data/`);
  }

  console.log("Reading fields of study (Bachelor's programs)...");
  const programsByUnit = await bachelorPrograms();
  console.log(`  ${programsByUnit.size} institutions award Bachelor's degrees`);

  const ds: Dataset = emptyDataset();
  const checkedOn = today();
  const slugs = new Set<string>();

  console.log("Reading institutions...");
  for await (const r of rows(paths.scorecardInstitutions)) {
    if (r.CURROPER !== "1") continue; // currently operating
    const programs = programsByUnit.get(r.UNITID);
    if (!programs?.length) continue; // only institutions with Bachelor's programs

    const unitId = Number(r.UNITID);
    const schoolUrl = `https://collegescorecard.ed.gov/school/?${unitId}`;
    const source = (kind: "costs" | "admissions" | "programs", year: string | null): SourceRow => ({
      id: stableId("source", "scorecard", unitId, kind),
      url: schoolUrl,
      page_title: `College Scorecard: ${r.INSTNM} (${kind})`,
      publisher: PUBLISHER,
      is_official: true,
      academic_year: year,
      status: "last_cycle",
      checked_on: checkedOn,
      checked_by: "script:scorecard",
      note: kind === "programs" ? "Programs with Bachelor's degrees awarded (Field of Study file, released Oct 2026)" : null,
    });
    const costSource = source("costs", COST_YEAR);
    const admissionsSource = source("admissions", ADMISSIONS_YEAR);
    const programSource = source("programs", null);
    ds.sources.push(costSource, admissionsSource, programSource);

    let slug = slugify(r.INSTNM);
    if (slugs.has(slug)) slug = `${slug}-${slugify(r.CITY)}`;
    if (slugs.has(slug)) slug = `${slug}-${unitId}`;
    slugs.add(slug);

    const universityId = stableId("university", "scorecard", unitId);
    const admitRate = num(r.ADM_RATE);
    ds.universities.push({
      id: universityId,
      slug,
      name: r.INSTNM,
      country_code: "US",
      country: "United States",
      city: r.CITY || null,
      region: r.STABBR || null,
      type: CONTROL[r.CONTROL] ?? "unknown",
      website: url(r.INSTURL),
      admissions_url: null,
      net_price_calculator_url: url(r.NPCURL),
      admit_rate: admitRate,
      admit_rate_source_id: admitRate == null ? null : admissionsSource.id,
      highly_selective: null,
      highly_selective_source_id: null,
      data_tier: "official_bulk",
      scorecard_unitid: unitId,
    });

    for (const p of programs) {
      ds.programs.push({
        id: stableId("program", unitId, p.cip),
        university_id: universityId,
        name: p.name,
        degree_level: "bachelor",
        major_group: majorGroupFromCip(p.cip),
        cip_code: p.cip,
        language: "English",
        duration_years: null,
        source_id: programSource.id,
      });
    }

    // SAT: section ranges are published; the total range is derived by adding them.
    const policy = TEST_POLICY[r.ADMCON7] ?? "unknown";
    const math = [num(r.SATMT25), num(r.SATMT75)];
    const rw = [num(r.SATVR25), num(r.SATVR75)];
    const sat = (type: string, low: number | null, high: number | null, derived: boolean): RequirementRow => ({
      id: stableId("requirement", unitId, type),
      university_id: universityId,
      program_id: null,
      type,
      policy,
      minimum: null,
      range_low: low,
      range_high: high,
      range_is_derived: derived,
      accepted_diplomas: null,
      rule: null,
      source_id: admissionsSource.id,
    });
    if (math[0] != null && math[1] != null) ds.requirements.push(sat("sat_math", math[0], math[1], false));
    if (rw[0] != null && rw[1] != null) ds.requirements.push(sat("sat_reading_writing", rw[0], rw[1], false));
    if (math[0] != null && math[1] != null && rw[0] != null && rw[1] != null) {
      ds.requirements.push(sat("sat_total", math[0] + rw[0], math[1] + rw[1], true));
    } else if (policy !== "unknown") {
      ds.requirements.push(sat("sat_total", null, null, false)); // the policy is known, the range is not
    }

    // Costs. International students pay the out-of-state price at US public universities.
    const cost = (category: string, amount: number | null, note: string) => {
      if (amount == null) return;
      ds.costs.push({
        id: stableId("cost", unitId, category),
        university_id: universityId,
        program_id: null,
        category,
        phase: "yearly",
        applies_to_years: null,
        amount_min: amount,
        amount_max: amount,
        currency: "USD",
        payment_frequency: "yearly",
        payment_timing: null,
        is_mandatory: category !== "personal",
        academic_year: COST_YEAR,
        note,
        source_id: costSource.id,
      });
    };
    cost("tuition", num(r.TUITIONFEE_OUT), "Tuition and required fees, out-of-state price");
    const onCampus = num(r.ROOMBOARD_ON);
    cost("room_board", onCampus ?? num(r.ROOMBOARD_OFF), onCampus != null ? "Housing and food, on campus" : "Housing and food, off campus");
    cost("books", num(r.BOOKSUPPLY), "Books and supplies");
    cost("personal", num(r.OTHEREXPENSE_ON) ?? num(r.OTHEREXPENSE_OFF), "Other expenses (personal and transport)");
  }

  writeJson(paths.scorecardOut, ds);
  console.log(`Wrote ${paths.scorecardOut}`);
  console.log(`  universities ${ds.universities.length}, programs ${ds.programs.length}, requirements ${ds.requirements.length}, costs ${ds.costs.length}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
