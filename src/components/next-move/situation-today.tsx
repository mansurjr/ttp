// "Your situation today" (spec 2.4 screen): scores, list counts, budget and Matches per funding group.
import { Panel, Stat, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { nm } from "@/content/next-move";
import { date, money } from "@/lib/format";
import type { FundingGroup, OpportunityResult } from "@/logic/opportunities";
import type { StudentInput } from "@/logic/evaluate";
import type { TestStatus } from "@/services/student";
import { GROUP_TONE } from "./tones";

const GROUPS: FundingGroup[] = [1, 2, 3, 4];
const amount = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Budget label with the US$ value and official exchange-rate date for another currency (spec 4.5). */
function BudgetLabel({ currency, usdCents, rateDate, known }: {
  currency: string;
  usdCents: number | null;
  rateDate?: string | null;
  known: boolean;
}) {
  if (currency === "USD" || !known) return <>{nm.today.budget}</>;
  return (
    <>
      {nm.today.budget}
      <span className="text-ink">
        · {usdCents != null ? nm.today.aboutUsd(money(usdCents)) : nm.today.budgetNotConfirmed}
      </span>
      {usdCents != null && rateDate ? (
        <span className="text-muted">({nm.today.rateDate(date(rateDate))})</span>
      ) : null}
    </>
  );
}

function testDisplay(score: number | undefined, status: TestStatus | undefined, format: (v: number) => string) {
  if (score != null) return { text: format(score), taken: true };
  if (status === "planned") return { text: nm.today.planned, taken: false };
  return { text: nm.today.notTaken, taken: false };
}

export function SituationToday({ input, budgetKnown, today, budgetUsdCents, rateDate, testStatuses }: {
  input: StudentInput;
  /** No budget in the profile: "Not confirmed", never "0 USD" (spec 1.6 rule 2). */
  budgetKnown: boolean;
  today: OpportunityResult["today"];
  budgetUsdCents: number | null;
  rateDate?: string | null;
  testStatuses?: { sat: TestStatus; ielts: TestStatus; toefl: TestStatus };
}) {
  const { sat, ielts, toefl } = input.tests;
  const { currency } = input.budget;
  const satView = testDisplay(sat, testStatuses?.sat, (v) => String(v));
  const useToefl = ielts == null && testStatuses?.ielts !== "planned" && (toefl != null || testStatuses?.toefl === "planned");
  const englishLabel = useToefl ? nm.today.toefl : nm.today.ielts;
  const englishView = useToefl
    ? testDisplay(toefl?.score, testStatuses?.toefl, (v) => (toefl?.scale === "0-120" ? String(v) : `${v} / 6`))
    : testDisplay(ielts, testStatuses?.ielts, (v) => v.toFixed(1));

  return (
    <Panel labelledBy="today-title">
      <h2 id="today-title" className="font-display text-lg font-semibold text-navy">{nm.today.title}</h2>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label={nm.today.sat} value={satView.text} size={satView.taken ? "big" : "text"} />
        <Stat label={englishLabel} value={englishView.text} size={englishView.taken ? "big" : "text"} />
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
            label={<Badge tone={GROUP_TONE[g]}>{nm.groupName(g)}: {nm.groups[g].label}</Badge>}
          />
        ))}
      </dl>
    </Panel>
  );
}
