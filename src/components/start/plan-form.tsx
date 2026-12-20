"use client";
// "Build my plan" (spec F3): guided 5-step wizard showing one step at a time.
// Each Continue press checks only the current step with parseProfileForm; the server checks everything again on save.
import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition, type FormEvent, type ReactNode } from "react";
import { saveProfile, type SaveProfileState } from "@/app/(app)/start/actions";
import { useFocusFirstError } from "@/components/account/form-focus";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { Icon, icons } from "@/components/ui/icons";
import { Select } from "@/components/ui/select";
import { Panel } from "@/components/ui/surface";
import { MAJOR_GROUPS } from "@/config/majors";
import { DESTINATION_COUNTRIES, ENTRY_YEARS } from "@/config/scope";
import { startText as s } from "@/content/start";
import { countryName } from "@/logic/countries";
import { homeCurrency } from "@/logic/currency";
import { parseProfileForm } from "@/logic/profile-form";
import { ChoiceGroup, CountryChips, TextField } from "./controls";
import { CountrySelect } from "./country-select";

type Values = Record<string, string | string[]>;

const DEFAULTS: Values = {
  firstName: "", citizenship: "", residenceCountry: "", graduationYear: "", entryYear: String(ENTRY_YEARS[0]), majorGroup: "",
  secondMajorGroup: "", diplomaType: "", gpaValue: "", gpaScale: "", satStatus: "not_taken", satScore: "",
  englishTest: "ielts", englishStatus: "not_taken", englishScore: "", budgetAmount: "", budgetCurrency: "USD",
  fundingNeed: "", wantedCountries: [], avoidedCountries: [],
};
const LISTS = ["wantedCountries", "avoidedCountries"];
const GRADUATION_YEARS = Array.from({ length: 13 }, (_, i) => 2020 + i);
const DRAFT_KEY = "ttp-plan-wizard:v1";

interface SavedWizardDraft {
  scope: string;
  step: number;
  maxReached: number;
  values: Values;
  currencyTouched: boolean;
  residenceTouched: boolean;
}

function readWizardDraft(scope: string): SavedWizardDraft | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWizardDraft>;
    if (!parsed || parsed.scope !== scope || typeof parsed.step !== "number" || !parsed.values || typeof parsed.values !== "object") {
      return null;
    }
    const step = Math.max(0, Math.min(STEPS.length - 1, Math.trunc(parsed.step)));
    const maxReached = Math.max(step, Math.min(STEPS.length - 1, Math.trunc(parsed.maxReached ?? step)));
    return {
      scope,
      step,
      maxReached,
      values: parsed.values as Values,
      currencyTouched: Boolean(parsed.currencyTouched),
      residenceTouched: Boolean(parsed.residenceTouched),
    };
  } catch {
    return null;
  }
}

function writeWizardDraft(draft: SavedWizardDraft): void {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors (private browsing / full quota).
  }
}

function clearWizardDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}

const noopSubscribe = () => () => {};

const STEPS = [
  { key: "country", ...s.steps.country, fields: ["citizenship", "residenceCountry"] },
  { key: "studies", ...s.steps.studies, fields: ["firstName", "graduationYear", "entryYear", "majorGroup", "secondMajorGroup", "diplomaType", "gpaValue", "gpaScale"] },
  { key: "tests", ...s.steps.tests, fields: ["satStatus", "satScore", "englishTest", "englishStatus", "englishScore"] },
  { key: "budget", ...s.steps.budget, fields: ["budgetAmount", "budgetCurrency", "fundingNeed"] },
  { key: "countries", ...s.steps.countries, fields: ["wantedCountries", "avoidedCountries"] },
] as const;

const TOTAL = STEPS.length;
// While the plan saves, its buttons are aria-disabled, not disabled: a disabled button drops keyboard focus.
const BUSY = "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";
const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
const COUNTRIES = DESTINATION_COUNTRIES.map((code) => ({ code, name: countryName(code) }));

/** Keeps DEFAULTS when a loaded profile has null/empty scalar columns (e.g. budgetCurrency). */
function mergeInitial(initial: Values | null): Values {
  if (!initial) return DEFAULTS;
  const merged: Values = { ...DEFAULTS };
  for (const [key, value] of Object.entries(initial)) {
    if (Array.isArray(value) || (value != null && value !== "")) merged[key] = value;
  }
  return merged;
}

/** Validates only one step via parseProfileForm so Zod superRefine runs even while later steps are still blank. */
function validateStep(stepIndex: number, values: Values, currencies: string[]): Record<string, string> {
  const probe: Values = {
    citizenship: "UZ",
    residenceCountry: "UZ",
    entryYear: String(ENTRY_YEARS[0]),
    majorGroup: MAJOR_GROUPS[0].value,
    satStatus: "not_taken",
    englishTest: "none",
    englishStatus: "not_taken",
    budgetAmount: "0",
    budgetCurrency: currencies[0] ?? "USD",
    fundingNeed: "partial",
    wantedCountries: [],
    avoidedCountries: [],
  };
  const fields = STEPS[stepIndex].fields;
  for (const field of fields) probe[field] = values[field];
  const parsed = parseProfileForm(probe, currencies);
  if (parsed.ok) return {};
  const stepErrors: Record<string, string> = {};
  for (const field of fields) {
    if (parsed.errors[field]) stepErrors[field] = parsed.errors[field];
  }
  return stepErrors;
}

function firstErrorStep(errors: Record<string, string>): number {
  const keys = Object.keys(errors);
  for (let i = 0; i < TOTAL; i++) {
    if (STEPS[i].fields.some((f) => keys.includes(f))) return i;
  }
  return TOTAL - 1;
}

function StepBar({ step, maxReached, editing, onJump }: {
  step: number;
  maxReached: number;
  editing: boolean;
  onJump: (target: number) => void;
}) {
  return (
    <nav aria-label={s.stepsLabel} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-navy">{s.progress(step + 1, TOTAL)}</span>
        <span className="text-sm font-medium text-muted">{STEPS[step].shortTitle}</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={TOTAL}
        aria-valuenow={step + 1}
        aria-valuetext={s.progress(step + 1, TOTAL)}
        className="grid grid-cols-5 gap-1.5"
      >
        {STEPS.map((item, i) => (
          <span key={item.key} className={`h-1.5 rounded-full transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${i <= step ? "bg-blue" : "bg-line-strong"}`} />
        ))}
      </div>
      <ol className="hidden grid-cols-5 gap-1.5 sm:grid">
        {STEPS.map((item, i) => {
          const active = i === step;
          const reachable = editing || i <= maxReached;
          return (
            <li key={item.key}>
              <Button
                variant="unstyled"
                disabled={!reachable}
                aria-current={active ? "step" : undefined}
                onClick={() => onJump(i)}
                className={`flex min-h-11 w-full items-center gap-1.5 rounded-lg px-1 py-1 text-left text-sm font-medium outline-none disabled:opacity-55 ${
                  active ? "text-blue" : reachable ? "cursor-pointer text-muted hover:text-navy" : "text-muted"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    active ? "bg-blue text-white" : i < step ? "bg-info-soft text-blue" : "bg-surface text-muted"
                  }`}
                >
                  {i < step ? <Icon icon={icons.done} size={12} /> : i + 1}
                </span>
                <span className="truncate">{item.shortTitle}</span>
              </Button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepCard({ n, title, headingRef, children }: {
  n: number;
  title: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  children: ReactNode;
}) {
  return (
    <Panel key={n} labelledBy={`step-${n}`} className="flex animate-fade-in flex-col gap-5">
      <header className="flex items-center gap-3">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-info-soft text-sm font-semibold text-blue">
          {n}
        </span>
        <h2 ref={headingRef} id={`step-${n}`} tabIndex={-1} className="font-display text-xl font-semibold text-navy outline-none">
          {title}
        </h2>
      </header>
      {children}
    </Panel>
  );
}

/** currencies: USD plus every currency with a saved official rate (the server checks the same list). */
export function PlanForm({ initial, editing, currencies, draftScope = "default" }: {
  initial: Values | null;
  editing: boolean;
  currencies: string[];
  draftScope?: string;
}) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const restored = isClient ? readWizardDraft(draftScope) : null;
  return (
    <PlanFormInner
      key={isClient ? `client:${draftScope}` : `ssr:${draftScope}`}
      initial={initial}
      editing={editing}
      currencies={currencies}
      draftScope={draftScope}
      restored={restored}
      persist={isClient}
    />
  );
}

function PlanFormInner({ initial, editing, currencies, draftScope, restored, persist }: {
  initial: Values | null;
  editing: boolean;
  currencies: string[];
  draftScope: string;
  restored: SavedWizardDraft | null;
  persist: boolean;
}) {
  const [state, formAction] = useActionState<SaveProfileState, FormData>(saveProfile, { errors: {}, values: {} });
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState<Values>(() => (restored ? mergeInitial(restored.values) : mergeInitial(initial)));
  const [step, setStep] = useState(() => restored?.step ?? 0);
  const [maxReached, setMaxReached] = useState(() => Math.max(editing ? TOTAL - 1 : 0, restored?.maxReached ?? 0));
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  // Server errors stay hidden for fields the student has since edited.
  const [edited, setEdited] = useState<{ for: SaveProfileState; fields: string[] }>({ for: state, fields: [] });
  const [currencyTouched, setCurrencyTouched] = useState(() => restored?.currencyTouched ?? Boolean(initial?.budgetCurrency));
  // "Where do you live?" follows the citizenship until the student changes it.
  const [residenceTouched, setResidenceTouched] = useState(() =>
    restored?.residenceTouched ?? (Boolean(initial?.residenceCountry) && initial?.residenceCountry !== initial?.citizenship),
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastFocusedStep = useRef(restored?.step ?? 0);

  // Persist wizard progress after every edit and step transition once hydrated so SSR never overwrites a saved draft.
  useEffect(() => {
    if (!persist) return;
    writeWizardDraft({ scope: draftScope, step, maxReached, values, currencyTouched, residenceTouched });
  }, [persist, draftScope, step, maxReached, values, currencyTouched, residenceTouched]);

  // Jump to the earliest step with a server error after a failed save (React state adjustment during render).
  const [handledState, setHandledState] = useState(state);
  if (handledState !== state) {
    setHandledState(state);
    if (Object.keys(state.errors).length > 0) {
      setStep(firstErrorStep(state.errors));
      setLocalErrors({});
    }
  }

  useEffect(() => {
    if (lastFocusedStep.current === step) return;
    lastFocusedStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest", behavior: "auto" });
  }, [step]);
  // Runs after the heading focus above, so a field the server sent back as wrong gets the focus.
  const formRef = useRef<HTMLFormElement>(null);
  useFocusFirstError(formRef, state, Object.keys(state.errors).length > 0);

  const editedNow = edited.for === state ? edited.fields : [];
  const errors: Record<string, string> = {};
  for (const [k, v] of Object.entries(state.errors)) {
    if (!editedNow.includes(k)) errors[k] = v;
  }
  Object.assign(errors, localErrors);

  const str = (key: string) => String(values[key] ?? "");
  const list = (key: string) => (Array.isArray(values[key]) ? (values[key] as string[]) : []);
  const clearError = (keys: string[]) => {
    setLocalErrors((prev) => {
      if (!keys.some((k) => k in prev)) return prev;
      const next = { ...prev };
      for (const k of keys) delete next[k];
      return next;
    });
    setEdited((prev) => ({ for: state, fields: [...(prev.for === state ? prev.fields : []), ...keys] }));
  };
  const set = (key: string) => (value: string | string[]) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError([key]);
  };

  const chooseCitizenship = (code: string) => {
    setValues((v) => ({
      ...v,
      citizenship: code,
      ...(residenceTouched ? {} : { residenceCountry: code }),
      // The home currency is only a starting point; a currency the student picked stays.
      ...(!currencyTouched ? { budgetCurrency: homeCurrency(code, currencies) } : {}),
    }));
    clearError(residenceTouched ? ["citizenship"] : ["citizenship", "residenceCountry"]);
  };

  const moveTo = (target: number) => {
    setLocalErrors({});
    setStep(target);
    setMaxReached((m) => Math.max(m, target));
  };

  const goNext = () => {
    const stepErrors = validateStep(step, values, currencies);
    if (Object.keys(stepErrors).length > 0) {
      setLocalErrors(stepErrors);
      return;
    }
    moveTo(Math.min(TOTAL - 1, step + 1));
  };

  const goBack = () => {
    if (pending || step === 0) return;
    moveTo(step - 1);
  };

  // Pressing Enter on steps 1-4 advances instead of submitting early. Step 5 sends all values to the server.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (step < TOTAL - 1) {
      goNext();
      return;
    }
    const stepErrors = validateStep(step, values, currencies);
    if (Object.keys(stepErrors).length > 0) {
      setLocalErrors(stepErrors);
      return;
    }
    const data = new FormData();
    for (const [key, value] of Object.entries(values)) {
      if (LISTS.includes(key)) (value as string[]).forEach((item) => data.append(key, item));
      else data.set(key, String(value));
    }
    clearWizardDraft();
    startTransition(() => formAction(data));
  };

  const englishTest = str("englishTest");
  const isLast = step === TOTAL - 1;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-5">
      <StepBar step={step} maxReached={maxReached} editing={editing} onJump={moveTo} />

      {step === 0 ? (
        <StepCard n={1} title={s.steps.country.title} headingRef={headingRef}>
          <div className="grid gap-4 sm:grid-cols-2">
            <CountrySelect label={s.fields.citizenship} value={str("citizenship")} onChange={chooseCitizenship} error={errors.citizenship} />
            <CountrySelect
              label={s.fields.residence}
              value={str("residenceCountry")}
              onChange={(code) => { setResidenceTouched(true); set("residenceCountry")(code); }}
              error={errors.residenceCountry}
            />
          </div>
        </StepCard>
      ) : null}

      {step === 1 ? (
        <StepCard n={2} title={s.steps.studies.title} headingRef={headingRef}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={s.fields.firstName} value={str("firstName")} onChange={set("firstName")} error={errors.firstName} />
            <Select
              label={s.fields.graduationYear}
              placeholder={s.fields.choose}
              value={str("graduationYear") || "__none__"}
              options={[{ value: "__none__", label: s.fields.noSecondMajor }, ...GRADUATION_YEARS.map((y) => ({ value: String(y), label: String(y) }))]}
              onChange={(val) => set("graduationYear")(val === "__none__" ? "" : val)}
              error={errors.graduationYear}
            />
            <Select label={s.fields.entryYear} value={str("entryYear")} options={ENTRY_YEARS.map((y) => ({ value: String(y), label: String(y) }))} onChange={set("entryYear")} error={errors.entryYear} />
            <Select label={s.fields.major} placeholder={s.fields.choose} value={str("majorGroup")} options={MAJOR_GROUPS.map((m) => ({ value: m.value, label: m.label }))} onChange={set("majorGroup")} error={errors.majorGroup} />
            <Select
              label={s.fields.secondMajor}
              placeholder={s.fields.noSecondMajor}
              value={str("secondMajorGroup") || "__none__"}
              options={[{ value: "__none__", label: s.fields.noSecondMajor }, ...MAJOR_GROUPS.map((m) => ({ value: m.value, label: m.label }))]}
              onChange={(val) => set("secondMajorGroup")(val === "__none__" ? "" : val)}
              error={errors.secondMajorGroup}
            />
            <Select label={s.fields.diploma} placeholder={s.fields.choose} value={str("diplomaType")} options={options(s.diplomas)} onChange={set("diplomaType")} error={errors.diplomaType} />
            <TextField label={s.fields.gpa} inputMode="decimal" placeholder="3.8" value={str("gpaValue")} onChange={set("gpaValue")} error={errors.gpaValue} />
            <Select label={s.fields.gpaScale} placeholder={s.fields.choose} value={str("gpaScale")} options={options(s.gpaScales)} onChange={(val) => { set("gpaScale")(val); clearError(["gpaValue", "gpaScale"]); }} error={errors.gpaScale} />
          </div>
        </StepCard>
      ) : null}

      {step === 2 ? (
        <StepCard n={3} title={s.steps.tests.title} headingRef={headingRef}>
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
        </StepCard>
      ) : null}

      {step === 3 ? (
        <StepCard n={4} title={s.steps.budget.title} headingRef={headingRef}>
          <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
            <TextField label={s.fields.budgetAmount} inputMode="numeric" placeholder="3000" value={str("budgetAmount")} onChange={set("budgetAmount")} error={errors.budgetAmount} />
            <Select
              label={s.fields.currency}
              value={str("budgetCurrency")}
              // A saved currency that lost its rate stays visible, so the server can say why it is not accepted.
              options={[...currencies, ...(currencies.includes(str("budgetCurrency")) || !str("budgetCurrency") ? [] : [str("budgetCurrency")])].map((c) => ({ value: c, label: c }))}
              onChange={(c) => { setCurrencyTouched(true); set("budgetCurrency")(c); }}
              error={errors.budgetCurrency}
            />
          </div>
          <p className="text-sm text-muted">{s.fields.currencyHint}</p>
          <ChoiceGroup label={s.fields.fundingNeed} value={str("fundingNeed")} options={options(s.fundingNeeds)} onChange={set("fundingNeed")} error={errors.fundingNeed} />
        </StepCard>
      ) : null}

      {step === 4 ? (
        <StepCard n={5} title={s.steps.countries.title} headingRef={headingRef}>
          <CountryChips label={s.fields.wanted} values={list("wantedCountries")} options={COUNTRIES} onChange={set("wantedCountries")} error={errors.wantedCountries} />
          <Disclosure plain defaultOpen={list("avoidedCountries").length > 0 || Boolean(errors.avoidedCountries)} summary={s.fields.showAvoided}>
            <div className="pt-3">
              <CountryChips label={s.fields.avoided} values={list("avoidedCountries")} options={COUNTRIES} onChange={set("avoidedCountries")} error={errors.avoidedCountries} />
            </div>
          </Disclosure>
        </StepCard>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        {step > 0 ? (
          <Button variant="secondary" onClick={goBack} aria-disabled={pending} className={`${BUSY} w-full sm:w-auto`}>
            <Icon icon={icons.back} size={15} />
            {s.back}
          </Button>
        ) : (
          <span className="hidden sm:block" />
        )}
        {isLast ? (
          // Distinct keys stop React from mutating the Step 4 "button" into a "submit" mid-click (which auto-submitted Step 5).
          <Button key="submit" type="submit" variant="primary" aria-disabled={pending} aria-busy={pending} className={`${BUSY} w-full sm:w-auto`}>
            {pending ? <Icon icon={icons.working} size={16} /> : null}
            {pending ? s.pending : editing ? s.save : s.submit}
            {pending ? null : <Icon icon={icons.next} size={15} />}
          </Button>
        ) : (
          <Button
            key="next"
            variant="primary"
            onClick={(event) => {
              event.preventDefault();
              goNext();
            }}
            className="w-full sm:w-auto"
          >
            {s.next}
            <Icon icon={icons.next} size={15} />
          </Button>
        )}
      </div>
      {errors.form ? <p role="alert" className="text-sm font-medium text-bad">{errors.form}</p> : null}
    </form>
  );
}
