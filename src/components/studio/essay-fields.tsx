"use client";
// The fields around the editor (spec 2.6 Part 1 "Editor"): the official page, the question the student pastes from
// their own application, the kind and focus of the essay, its name and, when no limit is published, the limit the
// student sees in the application (spec 5.6). Uses shared Radix Select and labelled Field components.
import { TextField, TextareaField } from "@/components/ui/field";
import { Icon, icons } from "@/components/ui/icons";
import { Select } from "@/components/ui/select";
import { studioText, studioUi } from "@/content/studio";
import { ESSAY_FOCUSES, type EssayFocus, type EssayKind, type LimitUnit } from "@/logic/essay-kinds";

const e = studioUi.editor;

export interface EssaySettings {
  kind: EssayKind;
  focus: EssayFocus;
  title: string;
  limit: { value: string; unit: LimitUnit };
}

/** Only links to an https page are shown. */
export function OfficialLink({ url }: { url: string | null }) {
  if (!url || !/^https:\/\//i.test(url)) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-blue hover:underline">
      {e.officialPage}
      <span className="sr-only">{` (${e.newTab})`}</span>
      <Icon icon={icons.external} size={16} />
    </a>
  );
}

export function SettingsFields({ id, settings, kinds, ownEssay, needsLimit, onChange }: {
  id: string;
  settings: EssaySettings;
  kinds: readonly EssayKind[];
  ownEssay: boolean;
  needsLimit: boolean;
  onChange: (next: EssaySettings) => void;
}) {
  const set = (patch: Partial<EssaySettings>) => onChange({ ...settings, ...patch });
  const kindOptions = kinds.map((k) => ({ value: k, label: studioText.kinds[k] }));
  const focusOptions = ESSAY_FOCUSES.map((f) => ({ value: f, label: studioText.focuses[f] }));
  const unitOptions = (["words", "characters"] as const).map((u) => ({ value: u, label: e.units[u] }));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {kinds.length > 1 ? (
        <Select
          id={`${id}-kind`}
          label={e.kind}
          value={settings.kind}
          options={kindOptions}
          onChange={(next) => set({ kind: next as EssayKind })}
        />
      ) : null}
      {settings.kind === "ucas" ? null : (
        <Select
          id={`${id}-focus`}
          label={e.focus}
          value={settings.focus}
          options={focusOptions}
          onChange={(next) => set({ focus: next as EssayFocus })}
        />
      )}
      {ownEssay ? (
        <TextField
          id={`${id}-title`}
          label={e.title}
          maxLength={120}
          value={settings.title}
          onChange={(title) => set({ title })}
        />
      ) : null}
      {needsLimit ? (
        <fieldset className="space-y-2 sm:col-span-2">
          <legend className="text-sm font-medium text-muted">{e.ownLimit}</legend>
          <p className="text-sm text-ink">{studioText.limit.enter}</p>
          <div className="grid gap-3 sm:grid-cols-[10rem_12rem]">
            <TextField
              id={`${id}-limit`}
              label={e.ownLimit}
              hideLabel
              inputMode="numeric"
              maxLength={6}
              placeholder="e.g. 650"
              value={settings.limit.value}
              onChange={(raw) => set({ limit: { ...settings.limit, value: raw.replace(/\D/g, "").slice(0, 6) } })}
            />
            <Select
              id={`${id}-unit`}
              label={e.ownLimitUnit}
              hideLabel
              value={settings.limit.unit}
              options={unitOptions}
              onChange={(next) => set({ limit: { ...settings.limit, unit: next as LimitUnit } })}
            />
          </div>
        </fieldset>
      ) : null}
    </div>
  );
}

export function QuestionField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <TextareaField
      id={id}
      label={label}
      rows={3}
      maxLength={2000}
      value={value}
      placeholder={e.questionPlaceholder}
      onChange={onChange}
    />
  );
}

/** Topics the university says a statement must cover (spec 5.6: MBZUAI, KFUPM). */
export function TopicsList({ topics }: { topics: readonly string[] }) {
  if (!topics.length) return null;
  return (
    <div className="rounded-xl bg-page px-4 py-3 text-sm leading-6 text-ink">
      <p className="font-semibold text-navy">{e.topics}</p>
      <ul className="mt-1 list-disc pl-5">
        {topics.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </div>
  );
}
