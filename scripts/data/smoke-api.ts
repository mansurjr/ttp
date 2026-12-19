// Smoke test against the real Supabase API (uses .env.local). Run: npm run db:smoke
// Checks what the app needs: public reads, no writes, anonymous demo sign-in, and own-rows-only access.

import { createClient } from "@supabase/supabase-js";

function check(label: string, ok: boolean, detail = ""): void {
  console.log(`  ${ok ? "PASS" : "FAIL"} ${label}${detail ? `: ${detail}` : ""}`);
  if (!ok) process.exitCode = 1;
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // use the environment as it is
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  console.log(`API: ${url}`);

  const visitor = createClient(url, anonKey, { auth: { persistSession: false } });
  const { count } = await visitor.from("universities").select("*", { count: "exact", head: true });
  check("Visitor reads the university list", (count ?? 0) > 0, `${count} universities`);

  const { data: checked } = await visitor.from("universities").select("name, admit_rate").eq("data_tier", "checked").order("name");
  check("5 checked universities", checked?.length === 5, checked?.map((u) => u.name.replace(/ \(.*\)/, "")).join(", "));

  const { error: writeError } = await visitor.from("sources").insert({ url: "x", is_official: true, status: "verified", checked_on: "2026-12-19", checked_by: "smoke" });
  check("Visitor cannot write shared data", !!writeError);

  const { data: rates } = await visitor.from("exchange_rates").select("currency, units_per_usd").eq("currency", "UZS");
  check("UZS exchange rate available", (rates?.length ?? 0) > 0, rates?.[0] ? `${rates[0].units_per_usd} per USD` : "");

  // Demo button (spec F1, F2): anonymous sign-in, then a private profile.
  const demo = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data: signIn, error: signInError } = await demo.auth.signInAnonymously();
  check("Anonymous demo sign-in", !signInError && !!signIn.user, signInError?.message ?? "");
  if (signIn.user) {
    const { error: profileError } = await demo.from("profiles").insert({ user_id: signIn.user.id, first_name: "Demo student (fictional)", citizenship: "UZ", is_demo_copy: true });
    check("Demo user creates their own profile", !profileError, profileError?.message ?? "");
    const { data: mine } = await demo.from("profiles").select("first_name");
    check("Demo user sees only their own profile", mine?.length === 1);

    // Clean up the test user (deleting the user deletes the profile: on delete cascade).
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { error: deleteError } = await admin.auth.admin.deleteUser(signIn.user.id);
    check("Test user deleted", !deleteError, deleteError?.message ?? "");
  }
}

main().catch((error) => {
  console.error(`FAILED: ${(error as Error).message}`);
  process.exit(1);
});
