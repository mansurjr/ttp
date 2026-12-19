// "Your situation today" (spec 2.4 screen): scores, list counts, budget and Matches per funding group.
import { InfoTip, Panel, Stat, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { nm } from "@/content/next-move";
import { date, money } from "@/lib/format";
import type { FundingGroup, OpportunityResult } from "@/logic/opportunities";
import type { StudentInput } from "@/logic/evaluate";
import { GROUP_TONE } from "./tones";

const GROUPS: FundingGroup[] = [1, 2, 3, 4];
const amount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Budget label with the US$ value for another currency; the rate date stays in the info icon. */
function BudgetLabel({ currency, usdCents, rateDate, known }: { currency: string; usdCents: number | null; rateDate: string | null; known: boolean }) {
  if (currency === "USD" || !known) return <>{nm.today.budget}</>;
  return (
    <>
      {nm.today.budget}
      <span className="text-ink">· {usdCents != null ? nm.today.aboutUsd(money(usdCents)) : nm.today.budgetNotConfirmed}</span>
      {usdCents != null && rateDate ? <InfoTip text={nm.today.rateOf(date(rateDate))} /> : null}
    </>
  );
}

export function SituationToday({ input, budgetKnown, today, budgetUsdCents, rateDate }: {
  input: StudentInput;
  /** No budget in the profile: "Not confirmed", never "0 USD" (spec 1.6 rule 2). */
  budgetKnown: boolean;
  today: OpportunityResult["today"];
  budgetUsdCents: number | null;
  rateDate: string | null;
}) {
  const { sat, ielts } = input.tests;
  const { currency } = input.budget;

  return (
    <Panel labelledBy="today-title">
      <h2 id="today-title" className="font-display text-lg font-semibold text-navy">{nm.today.title}</h2>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label={nm.today.sat} value={sat != null ? String(sat) : nm.today.notTaken} size={sat != null ? "big" : "text"} />
        <Stat label={nm.today.ielts} value={ielts != null ? ielts.toFixed(1) : nm.today.notTaken} size={ielts != null ? "big" : "text"} />
        <Stat label={nm.today.matches} value={String(today.matches)} size="big" />
        <Stat label={nm.today.notYet} value={String(today.notYet)} size="big" />
        <Stat
          className="col-span-2 sm:col-span-1"
          label={<BudgetLabel currency={currency} usdCents={budgetUsdCents} rateDate={rateDate} known={budgetKnown} />}
          value={budgetKnown ? `${amount.format(input.budget.amount)} ${currency}` : nm.today.budgetNotConfirmed}
          size={budgetKnown ? "normal" : "text"}
        />
      </dl>

      <h3 className="mt-8 text-sm font-semibold text-navy">{nm.today.groupsTitle}</h3>
      <dl className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {GROUPS.map((g) => (
          <Stat
            key={g}
            className={TILE}
            size="big"
            value={today.groups[g]}
            label={
              <>
                <Badge tone={GROUP_TONE[g]}>{nm.groupName(g)}: {nm.groups[g].label}</Badge>
                <InfoTip text={nm.groups[g].help} align="end" />
              </>
            }
          />
        ))}
      </dl>
    </Panel>
  );
}
