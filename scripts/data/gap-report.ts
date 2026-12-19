// Shows which facts the plan needs are loaded, and which could not be loaded and why.
// Writes ../data/reports/data-gaps.md and prints a short summary.

import { buildChecked } from "./checked";
import { mergeDatasets, paths, readJson, today, writeText, type Dataset, type ExchangeRateRow, type SourceRow } from "./lib";

const MARK: Record<string, string> = {
  verified: "✅ Verified",
  last_cycle: "🕒 Last cycle",
  unverified: "⚠️ Unverified",
  not_confirmed: "❔ Not confirmed",
  missing: "❌ Missing",
  second: "⚠️ Needs second check",
};

function label(source: SourceRow | undefined): string {
  if (!source) return MARK.missing;
  if (source.status === "verified" && source.checked_by.includes("needs second check")) return MARK.second;
  return MARK[source.status];
}

function pct(part: number, total: number): string {
  return total ? `${Math.round((part / total) * 100)}%` : "0%";
}

function main(): void {
  const scorecard = readJson<Dataset>(paths.scorecardOut);
  const staging = readJson<{ country_code: string; scorecard_unitid: number | null; tuition_amount: number | null; aid_policy_leads: string[] }[]>(paths.stagingOut);
  const rates = readJson<{ rows: ExchangeRateRow[]; failed: { currency: string; reason: string }[] }>(paths.ratesOut);
  if (!scorecard || !staging || !rates) throw new Error("Run scorecard.ts, oneprep-staging.ts and rates.ts first");

  const ds = mergeDatasets(scorecard, buildChecked());
  const sources = new Map(ds.sources.map((s) => [s.id, s]));
  const out: string[] = [];
  const line = (text = "") => out.push(text);

  line(`# Data gaps report`);
  line();
  line(`Generated ${today()} by \`npm run data:report\`. Labels follow spec F4.`);
  line();

  // ---- 1. Checked universities ----
  line(`## 1. The 5 demo universities (used by Matches, FutureProof and the advisor)`);
  line();
  const checked = ds.universities.filter((u) => u.data_tier === "checked");
  const facts = [
    "Admit rate", "Bachelor's program (CS)", "SAT policy", "SAT middle 50%", "English minimum", "Diploma rule",
    "Application deadline 2027", "Aid deadline", "Tuition", "Housing and food", "Books, personal, insurance",
    "Arrival costs (visa, flight, deposits)", "Funding: open to my citizenship", "Funding: renewal", "Funding: can combine",
    "What you must send",
  ];
  const short = (u: { name: string }) => u.name.replace(/ \(.*\)$/, "").replace("Massachusetts Institute of Technology", "MIT").replace("The Hong Kong University of Science and Technology", "HKUST").replace("King Fahd University of Petroleum and Minerals", "KFUPM").replace("Mohamed bin Zayed University of Artificial Intelligence", "MBZUAI");
  line(`| Fact | ${checked.map(short).join(" | ")} |`);
  line(`|---|${checked.map(() => "---").join("|")}|`);

  const cell = (uId: string, fact: string): string => {
    const reqs = ds.requirements.filter((r) => r.university_id === uId);
    const costs = ds.costs.filter((c) => c.university_id === uId);
    const deadlines = ds.deadlines.filter((d) => d.university_id === uId);
    const awards = ds.scholarships.filter((s) => s.university_id === uId);
    const u = ds.universities.find((x) => x.id === uId)!;
    const src = (id: string | null) => (id ? sources.get(id) : undefined);
    switch (fact) {
      case "Admit rate":
        return u.admit_rate != null ? `${(u.admit_rate * 100).toFixed(1)}% ${label(src(u.admit_rate_source_id))}` : MARK.not_confirmed;
      case "Bachelor's program (CS)": {
        const p = ds.programs.find((x) => x.university_id === uId && x.major_group === "computer_science");
        return p ? label(src(p.source_id)) : MARK.missing;
      }
      case "SAT policy": {
        const r = reqs.find((x) => x.type === "sat_total");
        return r ? `${r.policy} ${label(src(r.source_id))}` : MARK.not_confirmed;
      }
      case "SAT middle 50%": {
        const r = reqs.find((x) => x.type === "sat_total" && x.range_low != null);
        const m = reqs.find((x) => x.type === "sat_total" && x.minimum != null);
        if (r) return `${r.range_low}–${r.range_high}${r.range_is_derived ? " (sum of sections)" : ""} ${label(src(r.source_id))}`;
        if (m) return `minimum ${m.minimum} ${label(src(m.source_id))}`;
        return MARK.not_confirmed;
      }
      case "English minimum": {
        const r = reqs.find((x) => ["ielts", "toefl_ibt_2026", "toefl_ibt_legacy", "duolingo", "step"].includes(x.type) && x.minimum != null);
        const any = reqs.find((x) => ["ielts", "toefl_ibt_2026", "toefl_ibt_legacy", "duolingo"].includes(x.type));
        if (r && r.type !== "step") return `${r.type.toUpperCase()} ${r.minimum} ${label(src(r.source_id))}`;
        if (r) return `STEP ${r.minimum}, IELTS equivalent not given ${MARK.not_confirmed}`;
        if (any) return `required, number ${MARK.not_confirmed}`;
        return MARK.not_confirmed;
      }
      case "Diploma rule":
        return reqs.some((x) => x.type === "diploma") ? "✅" : MARK.not_confirmed;
      case "Application deadline 2027": {
        const d = deadlines.filter((x) => x.kind === "application" && x.entry_year === 2027).sort((a, b) => a.date.localeCompare(b.date)).pop();
        if (!d) return MARK.not_confirmed;
        return `${d.date}${d.year_confirmed ? "" : " (year not printed)"} ${label(src(d.source_id))}`;
      }
      case "Aid deadline": {
        const d = deadlines.find((x) => x.kind === "aid");
        return d ? `${d.date} ${label(src(d.source_id))}` : awards.some((a) => a.application_needed === false) ? "No application needed" : MARK.not_confirmed;
      }
      case "Tuition": {
        const c = costs.find((x) => x.category === "tuition");
        if (c) return `${c.amount_min?.toLocaleString("en-US")} ${c.currency} (${c.academic_year ?? "year ?"}) ${label(src(c.source_id))}`;
        return awards.some((a) => a.type === "tuition_waiver") ? "Waived by policy" : MARK.not_confirmed;
      }
      case "Housing and food": {
        const c = costs.filter((x) => ["housing", "food", "room_board"].includes(x.category));
        const other = costs.find((x) => x.category === "other" && /housing/.test(x.note ?? ""));
        if (c.length) return `${[...new Set(c.map((x) => x.category))].join(" + ")} ${label(src(c[0].source_id))}`;
        if (other) return `inside "other" ${label(src(other.source_id))}`;
        return MARK.not_confirmed;
      }
      case "Books, personal, insurance": {
        const c = costs.filter((x) => ["books", "personal", "insurance"].includes(x.category));
        const other = costs.find((x) => x.category === "other");
        if (c.length) return `${c.map((x) => x.category).join(", ")}${c.some((x) => x.category === "insurance") ? "" : " (no insurance)"}`;
        if (other) return `inside "other" total`;
        return MARK.not_confirmed;
      }
      case "Arrival costs (visa, flight, deposits)":
        return costs.some((x) => x.phase === "arrival") ? "✅" : MARK.not_confirmed;
      case "Funding: open to my citizenship":
        if (!awards.length) return "No award found";
        return awards.map((a) => (a.citizenship_rule === "all" ? "all" : a.citizenship_rule === "listed" ? "list" : "❔")).join(", ");
      case "Funding: renewal":
        return awards.length ? awards.map((a) => (a.renewal_type === "unknown" ? "❔" : a.renewal_type)).join(", ") : "—";
      case "Funding: can combine":
        return awards.length ? awards.map((a) => (a.combine_rule === "unknown" ? "❔" : a.combine_rule)).join(", ") : "—";
      case "What you must send": {
        const n = ds.application_parts.filter((p) => p.university_id === uId).length;
        return n ? `${n} parts ✅` : MARK.not_confirmed;
      }
    }
    return "";
  };

  for (const fact of facts) line(`| ${fact} | ${checked.map((u) => cell(u.id, fact)).join(" | ")} |`);
  line();
  line(`**Notes and conflicts found while checking:**`);
  line();
  for (const s of ds.sources.filter((x) => x.checked_by !== "script:scorecard" && x.note)) line(`- ${s.page_title}: ${s.note}`);
  line();

  // ---- 2. Bulk official data ----
  const us = ds.universities.filter((u) => u.data_tier === "official_bulk");
  const has = (pred: (id: string) => boolean) => us.filter((u) => pred(u.id)).length;
  const reqBy = new Map<string, Set<string>>();
  for (const r of ds.requirements) {
    const set = reqBy.get(r.university_id) ?? new Set<string>();
    if (r.range_low != null) set.add(`${r.type}_range`);
    if (r.policy !== "unknown") set.add(`${r.type}_policy`);
    reqBy.set(r.university_id, set);
  }
  const costBy = new Map<string, Set<string>>();
  for (const c of ds.costs) costBy.set(c.university_id, (costBy.get(c.university_id) ?? new Set()).add(c.category));
  const progBy = new Set(ds.programs.map((p) => p.university_id));

  line(`## 2. US universities from College Scorecard (${us.length}, Explorer only, 🕒 Last cycle)`);
  line();
  line(`Costs are 2025-26. Admissions are Fall 2024 entrants. Source: US Department of Education.`);
  line();
  line(`| Fact | Loaded | Coverage |`);
  line(`|---|---:|---:|`);
  const rows: [string, number][] = [
    ["Bachelor's programs", has((id) => progBy.has(id))],
    ["Admit rate", us.filter((u) => u.admit_rate != null).length],
    ["SAT test policy (required / optional / not used)", has((id) => reqBy.get(id)?.has("sat_total_policy") ?? false)],
    ["SAT middle 50% (sum of sections)", has((id) => reqBy.get(id)?.has("sat_total_range") ?? false)],
    ["Tuition (out-of-state price)", has((id) => costBy.get(id)?.has("tuition") ?? false)],
    ["Housing and food", has((id) => costBy.get(id)?.has("room_board") ?? false)],
    ["Books", has((id) => costBy.get(id)?.has("books") ?? false)],
    ["Personal and transport", has((id) => costBy.get(id)?.has("personal") ?? false)],
    ["Net price calculator link", us.filter((u) => u.net_price_calculator_url).length],
  ];
  for (const [name, n] of rows) line(`| ${name} | ${n} | ${pct(n, us.length)} |`);
  line();
  line(`**Cannot be loaded from College Scorecard (0% for every school):** English minimum, aid for international students and citizenship rules, Fall 2027 deadlines, what each school asks you to send, health insurance, arrival costs, admissions page link. Scorecard is about US students, so these need a hand check (spec 5.4) on each school's own pages, the Common Data Set (section H6 for international aid) and the Common App requirements grid.`);
  line();

  // ---- 3. OnePrep staging ----
  const nonUs = staging.filter((s) => s.country_code !== "US");
  const usStaging = staging.filter((s) => s.country_code === "US");
  const linked = usStaging.filter((s) => s.scorecard_unitid).length;
  line(`## 3. The OnePrep copy (universities.json → private staging)`);
  line();
  line(`| Group | Rows | What happens |`);
  line(`|---|---:|---|`);
  line(`| US, linked to an official Scorecard record | ${linked} | Use the official record. The OnePrep numbers are not needed |`);
  line(`| US, not linked | ${usStaging.length - linked} | No Bachelor's programs in Scorecard (mostly certificate and for-profit schools), closed, or the name differs. Not useful for our students |`);
  line(`| Outside the US | ${nonUs.length} | Only hints for hand checks: ${nonUs.filter((s) => s.tuition_amount != null).length} have a tuition number with **no year and no period**. ${nonUs.filter((s) => s.aid_policy_leads.length).length} have links to aid pages to check |`);
  line();
  line(`No official bulk source exists for universities outside the US. Each one must be checked by hand (about 30 minutes, spec 5.4).`);
  line();

  // ---- 4. Exchange rates ----
  line(`## 4. Exchange rates`);
  line();
  line(`Loaded: ${rates.rows.map((r) => `${r.currency} (${r.rate_date}${r.kind === "peg" ? ", peg" : ""})`).join(", ")}.`);
  line();
  for (const f of rates.failed) line(`- **Could not load ${f.currency}:** ${f.reason}`);
  line();

  writeText(paths.gapReport, out.join("\n"));
  console.log(out.join("\n"));
  console.log(`\nWrote ${paths.gapReport}`);
}

main();
