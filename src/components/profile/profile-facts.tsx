// "Your plan" on My Profile (spec F8): the student's main facts as saved. Missing values say so; a test that
// was not taken shows "Not taken yet", never 0 (spec F3, 1.6 rule 2).
import Link from "next/link";
import type { AiProfile, TestView } from "@/ai/tool-context";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON, Panel, Stat, TILE } from "@/components/ui/surface";
import { profileText as p } from "@/content/profile";

const f = p.facts;

export function ProfileFacts({ profile }: { profile: AiProfile }) {
  const tests: { label: string; test: TestView }[] = [
    { label: p.tests.sat, test: profile.tests.sat },
    { label: p.tests.ielts, test: profile.tests.ielts },
    // Include TOEFL only when entered so the card stays concise.
    ...(profile.tests.toefl.status !== "not_entered" ? [{ label: p.tests.toefl, test: profile.tests.toefl }] : []),
  ];
  const major = profile.major ? (profile.second_major ? `${profile.major}, ${profile.second_major}` : profile.major) : f.notEntered;

  // Format family budget in the saved currency with safe fallback for unknown ISO codes.
  let formattedBudget = f.notEntered;
  if (profile.budget) {
    try {
      const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: profile.budget.currency, maximumFractionDigits: 0 }).format(profile.budget.amount);
      formattedBudget = f.budgetPerYear(amount);
    } catch {
      formattedBudget = f.budgetPerYear(`${profile.budget.amount} ${profile.budget.currency}`);
    }
  }

  return (
    <Panel labelledBy="profile-facts" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="profile-facts" className="font-display text-xl font-semibold text-navy">{f.title}</h2>
        <Link href="/start" className={BUTTON.primarySmall}>
          <Icon icon={icons.edit} size={15} />
          {p.editPlan}
        </Link>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat className={TILE} label={f.citizenship} value={profile.citizenship ?? f.notEntered} size="medium" tone={profile.citizenship ? "text-navy" : "text-muted"} />
        <div className={`${TILE} flex min-w-0 flex-col-reverse justify-end gap-1.5`}>
          <dt className="text-xs font-medium text-muted">{f.scores}</dt>
          <dd className="flex flex-wrap gap-x-5 gap-y-1">
            {tests.map(({ label, test }) => {
              const taken = test.status === "taken" && test.score != null;
              // Never show 0 for an untaken or planned test.
              const labelText = taken ? String(test.score) : test.status === "planned" ? f.planned : f.notTaken;
              return (
                <span key={label} className="inline-flex items-baseline gap-1.5">
                  <span className="text-xs font-semibold text-muted">{label}</span>
                  <span className={taken ? "font-display text-lg font-semibold text-navy" : "text-sm font-medium text-muted"}>{labelText}</span>
                </span>
              );
            })}
          </dd>
        </div>
        <Stat
          className={TILE}
          label={f.gpa}
          value={profile.gpa ? (profile.gpa.scale ? f.gpaOf(String(profile.gpa.value), profile.gpa.scale) : String(profile.gpa.value)) : f.notEntered}
          size="medium"
          tone={profile.gpa ? "text-navy" : "text-muted"}
        />
        <Stat className={TILE} label={f.budget} value={formattedBudget} size="medium" tone={profile.budget ? "text-navy" : "text-muted"} />
        <Stat
          className={TILE}
          label={f.countries}
          value={profile.wanted_countries.length ? profile.wanted_countries.join(", ") : f.anyCountry}
          size="text"
        />
        <Stat className={TILE} label={f.major} value={major} size="text" tone={profile.major ? "text-navy" : "text-muted"} />
        {profile.graduation_year != null ? (
          <Stat className={TILE} label={f.graduation} value={String(profile.graduation_year)} size="medium" tone="text-navy" />
        ) : null}
      </dl>
    </Panel>
  );
}
