"use client";
// Student activities editor on My Profile (public.activities, RLS own rows only).
// Uses shared TextField, TextareaField, and Button components.
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addActivity, deleteActivity, type SavedActivity } from "@/app/(app)/profile/actions";
import { Button } from "@/components/ui/button";
import { TextField, TextareaField } from "@/components/ui/field";
import { Icon, icons } from "@/components/ui/icons";
import { Panel, TILE } from "@/components/ui/surface";
import { profileText } from "@/content/profile";

const a = profileText.activities;

export function ActivitiesPanel({ initial }: { initial: SavedActivity[] }) {
  const router = useRouter();
  const [items, setItems] = useState<SavedActivity[]>(initial);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [category, setCategory] = useState("");
  const [hoursPerWeek, setHoursPerWeek] = useState("");
  const [weeksPerYear, setWeeksPerYear] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onAdd = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError(a.errorName);
      return;
    }
    startTransition(async () => {
      const res = await addActivity({
        name,
        role,
        category,
        description,
        hoursPerWeek,
        weeksPerYear,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setItems((prev) => [...prev, res.data]);
      setName("");
      setRole("");
      setCategory("");
      setHoursPerWeek("");
      setWeeksPerYear("");
      setDescription("");
      router.refresh();
    });
  };

  const onDelete = (id: string) => {
    setError(null);
    startTransition(async () => {
      const res = await deleteActivity(id);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    });
  };

  return (
    <Panel id="activities" labelledBy="profile-activities" className="scroll-mt-6 space-y-5">
      <div>
        <h2 id="profile-activities" className="font-display text-xl font-semibold text-navy">{a.title}</h2>
        <p className="mt-1 text-sm text-muted">{a.lead}</p>
      </div>

      {items.length ? (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className={`${TILE} flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between`}>
              <div className="min-w-0 space-y-1">
                <p className="font-semibold text-navy">
                  {item.name}
                  {item.role ? <span className="font-normal text-muted"> · {item.role}</span> : null}
                </p>
                {item.category || item.hours_per_week != null || item.weeks_per_year != null ? (
                  <p className="text-xs font-medium text-muted">
                    {[
                      item.category,
                      item.hours_per_week != null ? `${item.hours_per_week} hrs/wk` : null,
                      item.weeks_per_year != null ? `${item.weeks_per_year} wks/yr` : null,
                    ].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                {item.description ? <p className="text-sm text-ink">{item.description}</p> : null}
              </div>
              <Button variant="danger" disabled={pending} onClick={() => onDelete(item.id)} className="shrink-0 self-start">
                <Icon icon={icons.trash} size={14} />
                {a.remove}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{a.empty}</p>
      )}

      {error ? <p role="alert" className="text-sm font-medium text-bad">{error}</p> : null}

      <form onSubmit={onAdd} className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <TextField
          id="activity-name"
          label={a.name}
          required
          maxLength={120}
          placeholder={a.namePlaceholder}
          value={name}
          onChange={setName}
        />
        <TextField
          id="activity-role"
          label={a.role}
          maxLength={80}
          placeholder={a.rolePlaceholder}
          value={role}
          onChange={setRole}
        />
        <TextField
          id="activity-category"
          label={a.category}
          maxLength={60}
          placeholder={a.categoryPlaceholder}
          value={category}
          onChange={setCategory}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            id="activity-hours"
            label={a.hoursPerWeek}
            inputMode="decimal"
            maxLength={5}
            placeholder="e.g. 6"
            value={hoursPerWeek}
            onChange={(raw) => setHoursPerWeek(raw.replace(/[^\d.]/g, "").slice(0, 5))}
          />
          <TextField
            id="activity-weeks"
            label={a.weeksPerYear}
            inputMode="numeric"
            maxLength={2}
            placeholder="e.g. 36"
            value={weeksPerYear}
            onChange={(raw) => setWeeksPerYear(raw.replace(/\D/g, "").slice(0, 2))}
          />
        </div>
        <TextareaField
          id="activity-desc"
          label={a.description}
          rows={2}
          maxLength={400}
          placeholder={a.descriptionPlaceholder}
          value={description}
          onChange={setDescription}
          className="sm:col-span-2"
        />
        <div className="sm:col-span-2">
          <Button type="submit" variant="secondary" disabled={pending}>
            <Icon icon={icons.addTask} size={15} />
            {pending ? a.adding : a.add}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
