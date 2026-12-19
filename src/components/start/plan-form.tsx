"use client";
// "Build my plan" (spec F3): citizenship first, then studies, tests, budget and countries, on one page.
// The server checks every answer again (parseProfileForm); this form only keeps the answers and shows errors.
import { useActionState, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { saveProfile, type SaveProfileState } from "@/app/(app)/start/actions";
import { Disclosure } from "@/components/ui/disclosure";
import { Icon, icons } from "@/components/ui/icons";
import { Select } from "@/components/ui/select";
import { BUTTON, Panel } from "@/components/ui/surface";
import { MAJOR_GROUPS } from "@/config/majors";
import { BUDGET_CURRENCIES, DESTINATION_COUNTRIES, ENTRY_YEARS, HOME_CURRENCY, isSupportedCitizenship } from "@/config/scope";
import { startText as s } from "@/content/start";
import { ChoiceGroup, CountryChips, TextField } from "./controls";

type Values = Record<string, string | string[]>;

const DEFAULTS: Values = {
  firstName: "", citizenship: "", entryYear: String(ENTRY_YEARS[0]), majorGroup: "", diplomaType: "",
  gpaValue: "", gpaScale: "", satStatus: "not_taken", satScore: "", englishTest: "ielts", englishStatus: "not_taken",
  englishScore: "", budgetAmount: "", budgetCurrency: "USD", fundingNeed: "", wantedCountries: [], avoidedCountries: [],
};
const LISTS = ["wantedCountries", "avoidedCountries"];

const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
const COUNTRIES = DESTINATION_COUNTRIES.map((code) => ({ code, name: s.countries[code] ?? code }));

function Step({ n, title, help, children }: { n: number; title: string; help?: string; children: ReactNode }) {
  return (
    <Panel labelledBy={`step-${n}`} className="flex flex-col gap-5">
      <header className="flex items-start gap-3">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-info-soft text-sm font-semibold text-blue">{n}</span>
        <div>
          <h2 id={`step-${n}`} className="font-display text-lg font-semibold text-navy">{title}</h2>
          {help ? <p className="mt-0.5 text-sm text-muted">{help}</p> : null}
        </div>
      </header>
      {children}
    </Panel>
  );
}

export function PlanForm({ initial, editing }: { initial: Values | null; editing: boolean }) {
  const [state, formAction] = useActionState<SaveProfileState, FormData>(saveProfile, { errors: {}, values: {} });
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState<Values>({ ...DEFAULTS, ...initial });
  const [currencyTouched, setCurrencyTouched] = useState(Boolean(initial?.budgetCurrency));
  const errors = state.errors;

  const str = (key: string) => String(values[key] ?? "");
  const list = (key: string) => (Array.isArray(values[key]) ? (values[key] as string[]) : []);
  const set = (key: string) => (value: string | string[]) => setValues((v) => ({ ...v, [key]: value }));

  const chooseCitizenship = (code: string) => {
    setValues((v) => ({
      ...v,
      citizenship: code,
      // The home currency is only a starting point; a currency the student picked stays.
      ...(!currencyTouched && isSupportedCitizenship(code) ? { budgetCurrency: HOME_CURRENCY[code] } : {}),
    }));
  };

  // Submitted by hand, so React does not reset the fields when the server sends errors back.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) {
      if (LISTS.includes(key)) (value as string[]).forEach((item) => data.append(key, item));
      else data.set(key, String(value));
    }
    startTransition(() => formAction(data));
  };

  const other = str("citizenship") === "OTHER";
  const englishTest = str("englishTest");

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Step n={1} title={s.steps.country.title} help={s.steps.country.help}>
        <ChoiceGroup hideLabel label={s.steps.country.title} value={str("citizenship")} options={options(s.citizenships)} onChange={chooseCitizenship} error={other ? undefined : errors.citizenship} />
        {other ? (
          <p role="note" className="flex items-start gap-2 rounded-xl bg-info-soft px-4 py-3 text-sm text-info">
            <Icon icon={icons.info} size={16} className="mt-0.5" />
            {s.errors.citizenshipOther}
          </p>
        ) : null}
      </Step>

      <Step n={2} title={s.steps.studies.title}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={s.fields.firstName} value={str("firstName")} onChange={set("firstName")} error={errors.firstName} />
          <Select label={s.fields.entryYear} value={str("entryYear")} options={ENTRY_YEARS.map((y) => ({ value: String(y), label: String(y) }))} onChange={set("entryYear")} error={errors.entryYear} />
          <Select label={s.fields.major} placeholder={s.fields.choose} value={str("majorGroup")} options={MAJOR_GROUPS.map((m) => ({ value: m.value, label: m.label }))} onChange={set("majorGroup")} error={errors.majorGroup} />
          <Select label={s.fields.diploma} placeholder={s.fields.choose} value={str("diplomaType")} options={options(s.diplomas)} onChange={set("diplomaType")} error={errors.diplomaType} />
          <TextField label={s.fields.gpa} inputMode="decimal" placeholder="3.8" value={str("gpaValue")} onChange={set("gpaValue")} error={errors.gpaValue} />
          <Select label={s.fields.gpaScale} placeholder={s.fields.choose} value={str("gpaScale")} options={options(s.gpaScales)} onChange={set("gpaScale")} error={errors.gpaScale} />
        </div>
      </Step>

      <Step n={3} title={s.steps.tests.title} help={s.steps.tests.help}>
        <div className="flex flex-col gap-4">
          <ChoiceGroup label={s.fields.sat} value={str("satStatus")} options={options(s.testStatus)} onChange={set("satStatus")} error={errors.satStatus} />
          {str("satStatus") === "taken" ? (
            <TextField className="sm:max-w-56" label={s.fields.satScore} inputMode="numeric" placeholder={s.scorePlaceholder.sat} value={str("satScore")} onChange={set("satScore")} error={errors.satScore} />
          ) : null}
        </div>
        <div className="flex flex-col gap-4 border-t border-line pt-5">
          <ChoiceGroup label={s.fields.english} value={englishTest} options={options(s.englishTests)} onChange={set("englishTest")} error={errors.englishTest} />
          {englishTest !== "none" ? (
            <ChoiceGroup hideLabel label={s.fields.englishStatus(s.englishTests[englishTest])} value={str("englishStatus")} options={options(s.testStatus)} onChange={set("englishStatus")} error={errors.englishStatus} />
          ) : null}
          {englishTest !== "none" && str("englishStatus") === "taken" ? (
            <TextField className="sm:max-w-56" label={`${s.englishTests[englishTest]} ${s.fields.englishScore.toLowerCase()}`} inputMode="decimal" placeholder={s.scorePlaceholder[englishTest]} value={str("englishScore")} onChange={set("englishScore")} error={errors.englishScore} />
          ) : null}
        </div>
      </Step>

      <Step n={4} title={s.steps.budget.title} help={s.steps.budget.help}>
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <TextField label={s.fields.budgetAmount} inputMode="numeric" placeholder="3000" value={str("budgetAmount")} onChange={set("budgetAmount")} error={errors.budgetAmount} />
          <Select
            label={s.fields.currency}
            value={str("budgetCurrency")}
            options={BUDGET_CURRENCIES.map((c) => ({ value: c, label: c }))}
            onChange={(c) => { setCurrencyTouched(true); set("budgetCurrency")(c); }}
            error={errors.budgetCurrency}
          />
        </div>
        <ChoiceGroup cards label={s.fields.fundingNeed} value={str("fundingNeed")} options={Object.entries(s.fundingNeeds).map(([value, f]) => ({ value, label: f.label, help: f.help }))} onChange={set("fundingNeed")} error={errors.fundingNeed} />
      </Step>

      <Step n={5} title={s.steps.countries.title} help={s.steps.countries.help}>
        <CountryChips label={s.fields.wanted} values={list("wantedCountries")} options={COUNTRIES} onChange={set("wantedCountries")} error={errors.wantedCountries} />
        <Disclosure plain defaultOpen={list("avoidedCountries").length > 0 || Boolean(errors.avoidedCountries)} summary={s.fields.showAvoided}>
          <div className="pt-3">
            <CountryChips label={s.fields.avoided} values={list("avoidedCountries")} options={COUNTRIES} onChange={set("avoidedCountries")} error={errors.avoidedCountries} />
          </div>
        </Disclosure>
      </Step>

      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">{s.privacy}</p>
        <button type="submit" disabled={pending || other} className={`${BUTTON.primary} w-full sm:w-auto`}>
          {pending ? <Icon icon={icons.working} size={16} className="animate-spin" /> : null}
          {pending ? s.pending : editing ? s.save : s.submit}
          {pending ? null : <Icon icon={icons.next} size={15} />}
        </button>
      </div>
      {errors.form ? <p role="alert" className="text-sm font-medium text-bad">{errors.form}</p> : null}
    </form>
  );
}
