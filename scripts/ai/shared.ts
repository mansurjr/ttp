// Shared parts of the live AI checks (eval-advisor.ts, eval-report.ts): the flags, the demo student (spec 9.1),
// the checked university data and a provider that can print one line per model call.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import OpenAI from "openai";
import { findWrittenFacts, parseAdvisorAnswer } from "@/ai/checks";
import { readAiEnv } from "@/ai/config";
import { modelChain, parseModelList } from "@/ai/fallback";
import type { ProfileRows } from "@/ai/profile";
import type { AiClient } from "@/ai/service";
import { EXAMPLE_PROFILE, EXAMPLE_TESTS } from "@/config/example-student";
import { MATCHING_DATA_TIER } from "@/config/settings";
import { groupRecords, type Rows, type SourceRow, type StudentInput } from "@/logic/evaluate";

try {
  process.loadEnvFile(".env.local");
} catch {
  // use the environment as it is
}

// ---- Flags: --model <id> (one model, no chain), --fallback <ids> (configured model, then these), --verbose ----

const args = process.argv.slice(2);
export function flag(name: string): string | undefined {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
}
export const verbose = args.includes("--verbose");
const VALUE_FLAGS = ["--model", "--fallback", "--ask"];
/** A case number given on the command line, if any. */
export const onlyCase = args.find((arg, n) => /^\d+$/.test(arg) && !VALUE_FLAGS.includes(args[n - 1]));

/**
 * Applies --model and --fallback to the env, for the given model variable (the service reads the env for every
 * job). Returns the chain that will be tried, in order.
 */
export function chooseModels(variable: "AI_MODEL_ADVISOR" | "AI_MODEL_FAST"): string[] {
  const onlyModel = flag("--model");
  const fallback = flag("--fallback");
  if (fallback) process.env.AI_MODEL_FALLBACK = fallback;
  if (onlyModel) {
    process.env[variable] = onlyModel;
    process.env.AI_MODEL_FALLBACK = "";
  }
  const first = process.env[variable] || process.env.AI_MODEL_ADVISOR || "";
  return modelChain(first, parseModelList(process.env.AI_MODEL_FALLBACK));
}

// ---- Checked data, read like src/services/catalog.ts with a plain client (shared data is public, spec 7.3) ----

type Db = SupabaseClient;

async function select<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(`Database read failed: ${error.message}`);
  return (data ?? []) as T[];
}

async function loadRecords(db: Db) {
  const universities = await select<Rows["universities"][number]>(db.from("universities").select("*").eq("data_tier", MATCHING_DATA_TIER).order("name"));
  const ids = universities.map((u) => u.id);
  const [programs, requirements, deadlines, costs, scholarships, parts] = await Promise.all([
    select<Rows["programs"][number]>(db.from("programs").select("*").in("university_id", ids)),
    select<Rows["requirements"][number]>(db.from("requirements").select("*").in("university_id", ids)),
    select<Rows["deadlines"][number]>(db.from("deadlines").select("*").in("university_id", ids)),
    select<Rows["costs"][number]>(db.from("costs").select("*").in("university_id", ids)),
    select<Rows["scholarships"][number]>(db.from("scholarships").select("*").in("university_id", ids)),
    select<Rows["application_parts"][number]>(db.from("application_parts").select("*").in("university_id", ids)),
  ]);
  const sourceIds = [...new Set([...universities.map((u) => u.admit_rate_source_id), ...[programs, requirements, deadlines, costs, scholarships, parts].flat().map((r) => r.source_id)].filter((id): id is string => !!id))];
  const sources = await select<SourceRow>(db.from("sources").select("*").in("id", sourceIds));
  return groupRecords({ sources, universities, programs, requirements, deadlines, costs, scholarships, application_parts: parts });
}

async function loadRates(db: Db): Promise<Record<string, number>> {
  const rows = await select<{ currency: string; units_per_usd: number }>(db.from("exchange_rates").select("currency, rate_date, units_per_usd").order("rate_date", { ascending: false }));
  const rates: Record<string, number> = { USD: 1 };
  for (const r of rows) rates[r.currency] ??= Number(r.units_per_usd);
  return rates;
}

export async function loadCatalog() {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const [records, rates] = await Promise.all([loadRecords(db), loadRates(db)]);
  return { records, rates, today: new Date().toISOString().slice(0, 10) };
}

// ---- The demo student exactly as src/services/student.ts reads it ----

export const student: StudentInput = {
  citizenship: EXAMPLE_PROFILE.citizenship,
  residenceCountry: EXAMPLE_PROFILE.residence_country,
  birthYear: EXAMPLE_PROFILE.birth_year,
  graduationYear: EXAMPLE_PROFILE.graduation_year,
  entryYear: EXAMPLE_PROFILE.entry_year,
  diplomaType: EXAMPLE_PROFILE.diploma_type,
  majorGroup: EXAMPLE_PROFILE.major,
  secondMajorGroup: EXAMPLE_PROFILE.second_major,
  tests: { sat: 1480, ielts: 7.5 },
  wantedCountries: [...EXAMPLE_PROFILE.wanted_countries],
  avoidedCountries: [],
  fundingNeed: EXAMPLE_PROFILE.funding_need,
  budget: { amount: EXAMPLE_PROFILE.budget_amount, currency: EXAMPLE_PROFILE.budget_currency },
};

export function profileRows(activities: ProfileRows["activities"] = []): ProfileRows {
  return {
    profile: { ...EXAMPLE_PROFILE, wanted_countries: [...EXAMPLE_PROFILE.wanted_countries], avoided_countries: [] },
    tests: EXAMPLE_TESTS.map((t) => ({ ...t })),
    activities,
    honors: [],
  };
}

// ---- --verbose: the same provider as the app, with one line per model call ----

/** undefined = the service uses its own client. */
export function evalClient(): AiClient | undefined {
  if (!verbose) return undefined;
  const env = readAiEnv();
  if (!env) return undefined;
  const openai = new OpenAI({ baseURL: env.baseURL, apiKey: env.apiKey, maxRetries: 1 });
  return {
    env,
    // Like the app: a model that had no credit or a rate limit rests for the next cases.
    resting: new Map(),
    create: async (body, options) => {
      const started = Date.now();
      const seconds = () => ((Date.now() - started) / 1000).toFixed(1);
      try {
        const response = await openai.chat.completions.create(body, options);
        const choice = response.choices?.[0];
        const details = response.usage?.completion_tokens_details;
        const tools = choice?.message?.tool_calls?.length ?? 0;
        const mode = `tools ${body.tool_choice ?? "-"}, schema ${body.response_format ? "on" : "off"}, effort ${body.reasoning_effort ?? "-"}`;
        console.log(`    call ${body.model} [${mode}]: ${seconds()} s, ${choice?.finish_reason}, ${tools} tool calls, ${response.usage?.completion_tokens ?? 0} out (${details?.reasoning_tokens ?? 0} reasoning)`);
        if (!tools && choice?.message?.content) {
          const content = choice.message.content;
          console.log(`      reply: ${content.replace(/\s+/g, " ").slice(0, 160)}`);
          // Advisor turns only (they carry tools): what the server checks will make of this reply.
          if (body.tools) {
            const parsed = parseAdvisorAnswer(content);
            const facts = findWrittenFacts(parsed?.message ?? content).map((f) => `${f.kind} "${f.text}"`);
            console.log(`      read as: ${parsed ? "JSON answer" : content.includes("{") ? "broken JSON" : "plain text"} | facts: ${facts.join(", ") || "none"}`);
          }
        }
        return response;
      } catch (error) {
        console.log(`    call ${body.model}: ${seconds()} s, failed: ${error instanceof Error ? error.message.slice(0, 120) : "error"}`);
        throw error;
      }
    },
  };
}
