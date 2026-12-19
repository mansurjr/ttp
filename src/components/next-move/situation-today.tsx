// "Your situation today" (spec 2.4 screen): scores, list counts, budget and Matches per funding group.
import { Badge, Card } from "@/components/ui/ui";
import { nm } from "@/content/next-move";
import { date, money } from "@/lib/format";
import type { FundingGroup, OpportunityResult } from "@/logic/opportunities";
import type { StudentInput } from "@/logic/evaluate";
import { GROUP_TONE } from "./tones";

const GROUPS: FundingGroup[] = [1, 2, 3, 4];
const amount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function Stat({ label, value, help }: { label: string; value: string; help?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-ink">{value}</dd>
      {help ? <dd className="text-xs text-muted">{help}</dd> : null}
    </div>
  );
}

export function SituationToday({ input, today, budgetUsdCents, rateDate }: {
  input: StudentInput;
  today: OpportunityResult["today"];
  budgetUsdCents: number | null;
  rateDate: string | null;
}) {
  const { sat, ielts } = input.tests;
  const { currency } = input.budget;
  const budgetHelp = currency !== "USD"
    ? budgetUsdCents != null ? nm.today.aboutUsd(money(budgetUsdCents), rateDate ? date(rateDate) : null) : nm.today.budgetNotConfirmed
    : undefined;

  return (
    <Card>
      <h2 className="text-lg font-semibold text-navy">{nm.today.title}</h2>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label={nm.today.sat} value={sat != null ? String(sat) : nm.today.notTaken} />
        <Stat label={nm.today.ielts} value={ielts != null ? ielts.toFixed(1) : nm.today.notTaken} />
        <Stat label={nm.today.matches} value={String(today.matches)} />
        <Stat label={nm.today.notYet} value={String(today.notYet)} />
        <Stat label={nm.today.budget} value={`${amount.format(input.budget.amount)} ${currency}`} help={budgetHelp} />
      </dl>

      <h3 className="mt-6 text-sm font-semibold text-navy">{nm.today.groupsTitle}</h3>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {GROUPS.map((g) => (
          <li key={g} className="rounded-lg border border-line bg-page p-3">
            <Badge tone={GROUP_TONE[g]}>{nm.groupName(g)}: {nm.groups[g].label}</Badge>
            <p className="mt-2 text-base font-semibold text-ink">{nm.today.groupCount(today.groups[g])}</p>
            <p className="text-xs text-muted">{nm.groups[g].help}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
