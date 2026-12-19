// Builds table rows for the hand-checked universities (data/seed/checked-universities.ts).

import { CHECKED_UNIVERSITIES, SOURCES } from "../../data/seed/checked-universities";
import { emptyDataset, paths, stableId, writeJson, type Dataset } from "./lib";

export function buildChecked(): Dataset {
  const ds = emptyDataset();
  const sourceId = (key: string): string => {
    if (!SOURCES[key]) throw new Error(`Unknown source key: ${key}`);
    return stableId("source", "checked", key);
  };

  for (const [key, s] of Object.entries(SOURCES)) {
    ds.sources.push({
      id: sourceId(key),
      url: s.url,
      page_title: s.title,
      publisher: null,
      is_official: true,
      academic_year: s.year,
      status: s.status,
      checked_on: s.checkedOn,
      checked_by: s.checkedBy,
      note: s.note ?? null,
    });
  }

  for (const u of CHECKED_UNIVERSITIES) {
    // A checked university that also exists in College Scorecard keeps the same ID.
    const id = u.scorecardUnitId ? stableId("university", "scorecard", u.scorecardUnitId) : stableId("university", "checked", u.slug);
    ds.universities.push({
      id,
      slug: u.slug,
      name: u.name,
      country_code: u.countryCode,
      country: u.country,
      city: u.city,
      region: null,
      type: u.type,
      website: u.website,
      admissions_url: u.admissionsUrl,
      net_price_calculator_url: null,
      admit_rate: u.admitRate?.value ?? null,
      admit_rate_source_id: u.admitRate ? sourceId(u.admitRate.source) : null,
      highly_selective: null,
      highly_selective_source_id: null,
      data_tier: "checked",
      scorecard_unitid: u.scorecardUnitId ?? null,
    });

    for (const p of u.programs) {
      ds.programs.push({
        id: stableId("program", "checked", u.slug, p.name),
        university_id: id, name: p.name, degree_level: "bachelor", major_group: p.majorGroup,
        cip_code: null, language: "English", duration_years: null, source_id: sourceId(p.source),
      });
    }
    for (const r of u.requirements) {
      ds.requirements.push({
        id: stableId("requirement", "checked", u.slug, r.type),
        university_id: id, program_id: null, type: r.type, policy: r.policy,
        minimum: r.minimum ?? null, range_low: r.rangeLow ?? null, range_high: r.rangeHigh ?? null,
        range_is_derived: false, accepted_diplomas: null, rule: r.rule ?? null, source_id: sourceId(r.source),
      });
    }
    for (const d of u.deadlines) {
      ds.deadlines.push({
        id: stableId("deadline", "checked", u.slug, d.round, d.kind),
        university_id: id, program_id: null, entry_year: d.entryYear, round: d.round, kind: d.kind,
        date: d.date, year_confirmed: d.yearConfirmed ?? true, time: d.time ?? null, timezone: d.timezone ?? null,
        source_id: sourceId(d.source),
      });
    }
    u.costs.forEach((c, index) => {
      ds.costs.push({
        id: stableId("cost", "checked", u.slug, c.category, index),
        university_id: id, program_id: null, category: c.category, phase: "yearly",
        applies_to_years: c.appliesToYears ?? null, amount_min: c.min, amount_max: c.max ?? c.min,
        currency: c.currency, payment_frequency: c.frequency ?? "yearly", payment_timing: null,
        is_mandatory: c.mandatory ?? true, academic_year: c.year, note: c.note ?? null, source_id: sourceId(c.source),
      });
    });
    for (const s of u.scholarships) {
      ds.scholarships.push({
        id: stableId("scholarship", "checked", s.key),
        university_id: id, name: s.name, organization: u.name, type: s.type, covers: s.covers,
        amount_kind: s.amountKind ?? null, amount_max: s.amountMax ?? null, currency: s.currency ?? null,
        duration_years: null, renewal_type: s.renewal, renewal_conditions: s.renewalConditions ?? null,
        combine_rule: s.combine ?? "unknown", cannot_combine_with: null, combine_limit_amount: s.combineLimit ?? null,
        payment_timing: null, certainty: s.certainty, citizenship_rule: s.citizenship, eligible_citizenships: null,
        obligations: null, rules: s.rules ?? null, deadline: s.deadline ?? null,
        application_needed: s.applicationNeeded ?? null, partner_university_ids: null, source_id: sourceId(s.source),
      });
    }
    for (const p of u.parts) {
      ds.application_parts.push({
        id: stableId("part", "checked", u.slug, p.part),
        university_id: id, part: p.part, status: p.status, count: p.count ?? null,
        limit_value: p.limit ?? null, limit_unit: p.unit ?? null, required_topics: p.topics ?? null,
        source_id: sourceId(p.source),
      });
    }
  }
  return ds;
}

if (process.argv[1]?.endsWith("checked.ts")) {
  const ds = buildChecked();
  writeJson(paths.checkedOut, ds);
  console.log(`Wrote ${paths.checkedOut}: ${ds.universities.length} checked universities, ${ds.sources.length} sources`);
}
