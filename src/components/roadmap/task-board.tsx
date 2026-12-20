"use client";
// Interactive student Roadmap task board (spec F10): filter, add, edit, change status, and delete tasks.
// Uses shared Radix Select, ConfirmDialog, TextField, TextareaField, and Button components.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createRoadmapTask, deleteRoadmapTask, setRoadmapTaskStatus, updateRoadmapTask } from "@/app/(app)/roadmap/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField, TextareaField } from "@/components/ui/field";
import { Icon, icons } from "@/components/ui/icons";
import { Select } from "@/components/ui/select";
import { BUTTON, EmptyArt, Panel, Stat, TILE } from "@/components/ui/surface";
import { Badge } from "@/components/ui/ui";
import { roadmapText as r } from "@/content/roadmap";
import { date } from "@/lib/format";
import type { RoadmapTaskView, RoadmapUniversityOption, TaskPriority, TaskStatus } from "@/services/roadmap";

const PRIORITY_TONE: Record<TaskPriority, "bad" | "warn" | "info" | "off"> = {
  urgent: "bad",
  high: "warn",
  normal: "info",
  low: "off",
};

const STATUS_ORDER: TaskStatus[] = ["not_started", "in_progress", "done"];
const PRIORITIES: TaskPriority[] = ["urgent", "high", "normal", "low"];
const NO_UNIVERSITY = "__none__";

export function RoadmapBoard({
  initialTasks,
  universities,
}: {
  initialTasks: RoadmapTaskView[];
  universities: RoadmapUniversityOption[];
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<RoadmapTaskView[]>(initialTasks);
  const [filter, setFilter] = useState<"all" | TaskStatus>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoadmapTaskView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Add form state
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [newPriority, setNewPriority] = useState<TaskPriority>("normal");
  const [newUniversityId, setNewUniversityId] = useState<string>(NO_UNIVERSITY);

  // Edit form state
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("normal");
  const [editUniversityId, setEditUniversityId] = useState<string>(NO_UNIVERSITY);

  const openCount = tasks.filter((t) => t.status !== "done").length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const visible = filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  const uniById = new Map(universities.map((u) => [u.id, u]));
  const priorityOptions = PRIORITIES.map((p) => ({ value: p, label: r.priorities[p] }));
  const statusOptions = STATUS_ORDER.map((st) => ({ value: st, label: r.statuses[st] }));
  const universityOptions = [
    { value: NO_UNIVERSITY, label: r.fields.noUniversity },
    ...universities.map((u) => ({ value: u.id, label: u.name })),
  ];

  const onCreate = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!newTitle.trim()) {
      setError(r.errors.titleRequired);
      return;
    }
    const universityId = newUniversityId === NO_UNIVERSITY ? null : newUniversityId;
    startTransition(async () => {
      const res = await createRoadmapTask({
        title: newTitle,
        description: newDescription,
        dueDate: newDueDate || null,
        priority: newPriority,
        universityId,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      const uni = universityId ? uniById.get(universityId) ?? null : null;
      setTasks((prev) => [
        {
          id: res.data.id,
          universityId,
          universityName: uni?.name ?? null,
          universitySlug: uni?.slug ?? null,
          title: newTitle.trim(),
          description: newDescription.trim() || null,
          dueDate: newDueDate || null,
          priority: newPriority,
          status: "not_started",
          createdBy: "student",
          completedAt: null,
        },
        ...prev,
      ]);
      setNewTitle("");
      setNewDescription("");
      setNewDueDate("");
      setNewPriority("normal");
      setNewUniversityId(NO_UNIVERSITY);
      router.refresh();
    });
  };

  const beginEdit = (task: RoadmapTaskView) => {
    setError(null);
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditDueDate(task.dueDate ?? "");
    setEditPriority(task.priority);
    setEditUniversityId(task.universityId ?? NO_UNIVERSITY);
  };

  const onSaveEdit = (event: FormEvent, taskId: string) => {
    event.preventDefault();
    setError(null);
    if (!editTitle.trim()) {
      setError(r.errors.titleRequired);
      return;
    }
    const universityId = editUniversityId === NO_UNIVERSITY ? null : editUniversityId;
    startTransition(async () => {
      const res = await updateRoadmapTask({
        id: taskId,
        title: editTitle,
        description: editDescription,
        dueDate: editDueDate || null,
        priority: editPriority,
        universityId,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      const uni = res.data.universityId ? uniById.get(res.data.universityId) ?? null : null;
      setTasks((prev) =>
        prev.map((item) =>
          item.id === taskId
            ? {
                ...item,
                title: res.data.title,
                description: res.data.description,
                dueDate: res.data.dueDate,
                priority: res.data.priority,
                universityId: res.data.universityId,
                universityName: res.data.universityId ? (uni?.name ?? item.universityName) : null,
                universitySlug: res.data.universityId ? (uni?.slug ?? item.universitySlug) : null,
              }
            : item,
        ),
      );
      setEditingId(null);
      router.refresh();
    });
  };

  const onStatus = (taskId: string, status: TaskStatus) => {
    setError(null);
    startTransition(async () => {
      const res = await setRoadmapTaskStatus({ id: taskId, status });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setTasks((prev) =>
        prev
          .map((item) =>
            item.id === taskId
              ? { ...item, status, completedAt: status === "done" ? new Date().toISOString() : null }
              : item,
          )
          .sort((a, b) => Number(a.status === "done") - Number(b.status === "done")),
      );
      router.refresh();
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const taskId = deleteTarget.id;
    setError(null);
    startTransition(async () => {
      const res = await deleteRoadmapTask(taskId);
      setDeleteTarget(null);
      if (!res.success) {
        setError(res.error);
        return;
      }
      setTasks((prev) => prev.filter((item) => item.id !== taskId));
      if (editingId === taskId) setEditingId(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-3 gap-3">
        <Stat className={TILE} label={r.summary.total} value={String(tasks.length)} size="big" />
        <Stat className={TILE} label={r.summary.open} value={String(openCount)} size="big" tone="text-blue" />
        <Stat className={TILE} label={r.summary.done} value={String(doneCount)} size="big" tone="text-ok" />
      </dl>

      {error ? (
        <p role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
          {error}
        </p>
      ) : null}

      <Panel labelledBy="roadmap-list-title" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="roadmap-list-title" className="font-display text-xl font-semibold text-navy">
            {r.title}
          </h2>
          <div role="group" aria-label="Filter tasks by status" className="flex flex-wrap gap-1.5">
            {(["all", ...STATUS_ORDER] as const).map((key) => {
              const active = filter === key;
              return (
                <Button
                  key={key}
                  variant="unstyled"
                  aria-pressed={active}
                  onClick={() => setFilter(key)}
                  className={`min-h-10 cursor-pointer rounded-full px-3.5 text-sm font-medium transition-colors ${
                    active ? "bg-blue text-white" : "bg-page text-ink hover:text-blue"
                  }`}
                >
                  {r.filters[key]}
                </Button>
              );
            })}
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyArt
            art="clipboard"
            title={r.empty}
            action={
              <Link href="/advisor" className={BUTTON.primary}>
                {r.askAdvisor}
              </Link>
            }
          />
        ) : (
          <ul className="space-y-3">
            {visible.map((task) => (
              <li key={task.id} className="rounded-2xl bg-page p-4 ring-1 ring-line/60">
                {editingId === task.id ? (
                  <form onSubmit={(e) => onSaveEdit(e, task.id)} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField
                        id={`edit-title-${task.id}`}
                        label={r.fields.title}
                        required
                        maxLength={200}
                        value={editTitle}
                        onChange={setEditTitle}
                        className="sm:col-span-2"
                      />
                      <TextareaField
                        id={`edit-desc-${task.id}`}
                        label={r.fields.description}
                        rows={2}
                        maxLength={1000}
                        value={editDescription}
                        onChange={setEditDescription}
                        className="sm:col-span-2"
                      />
                      <TextField
                        id={`edit-date-${task.id}`}
                        type="date"
                        label={r.fields.dueDate}
                        value={editDueDate}
                        onChange={setEditDueDate}
                      />
                      <Select
                        id={`edit-priority-${task.id}`}
                        label={r.fields.priority}
                        value={editPriority}
                        options={priorityOptions}
                        onChange={(next) => setEditPriority(next as TaskPriority)}
                      />
                      <Select
                        id={`edit-uni-${task.id}`}
                        label={r.fields.university}
                        value={editUniversityId}
                        options={universityOptions}
                        onChange={setEditUniversityId}
                        className="sm:col-span-2"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" variant="primarySmall" disabled={pending}>
                        {pending ? r.fields.saving : r.fields.save}
                      </Button>
                      <Button variant="secondary" onClick={() => setEditingId(null)}>
                        {r.fields.cancel}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={`text-base font-semibold ${task.status === "done" ? "text-muted line-through" : "text-navy"}`}>
                          {task.title}
                        </p>
                        <Badge tone={PRIORITY_TONE[task.priority]}>{r.priorities[task.priority]}</Badge>
                      </div>
                      {task.description ? <p className="text-sm text-ink">{task.description}</p> : null}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Icon icon={icons.calendar} size={13} />
                          {task.dueDate ? `${r.due} ${date(task.dueDate)}` : r.noDate}
                        </span>
                        {task.universityName && task.universitySlug ? (
                          <Link href={`/universities/${task.universitySlug}`} className="text-blue hover:underline">
                            {task.universityName}
                          </Link>
                        ) : null}
                        <span>{r.source[task.createdBy]}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Select
                        id={`status-${task.id}`}
                        label={`Status for ${task.title}`}
                        hideLabel
                        value={task.status}
                        options={statusOptions}
                        onChange={(next) => onStatus(task.id, next as TaskStatus)}
                        className="w-36"
                      />
                      <Button variant="small" disabled={pending} onClick={() => beginEdit(task)}>
                        <Icon icon={icons.edit} size={14} />
                        {r.fields.edit}
                      </Button>
                      <Button variant="danger" disabled={pending} onClick={() => setDeleteTarget(task)}>
                        <Icon icon={icons.trash} size={14} />
                        {r.fields.delete}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel labelledBy="roadmap-add-title" className="space-y-4">
        <h2 id="roadmap-add-title" className="font-display text-xl font-semibold text-navy">
          {r.fields.addHeading}
        </h2>
        <form onSubmit={onCreate} className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="roadmap-new-title"
            label={r.fields.title}
            required
            maxLength={200}
            placeholder={r.fields.titlePlaceholder}
            value={newTitle}
            onChange={setNewTitle}
            className="sm:col-span-2"
          />
          <TextareaField
            id="roadmap-new-desc"
            label={r.fields.description}
            rows={2}
            maxLength={1000}
            placeholder={r.fields.descriptionPlaceholder}
            value={newDescription}
            onChange={setNewDescription}
            className="sm:col-span-2"
          />
          <TextField
            id="roadmap-new-date"
            type="date"
            label={r.fields.dueDate}
            value={newDueDate}
            onChange={setNewDueDate}
          />
          <Select
            id="roadmap-new-priority"
            label={r.fields.priority}
            value={newPriority}
            options={priorityOptions}
            onChange={(next) => setNewPriority(next as TaskPriority)}
          />
          <Select
            id="roadmap-new-uni"
            label={r.fields.university}
            value={newUniversityId}
            options={universityOptions}
            onChange={setNewUniversityId}
            className="sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" disabled={pending}>
              <Icon icon={icons.addTask} size={16} />
              {pending ? r.fields.adding : r.fields.add}
            </Button>
          </div>
        </form>
      </Panel>

      <ConfirmDialog
        open={deleteTarget != null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={r.fields.delete}
        description={r.fields.deleteConfirm}
        confirmLabel={r.fields.delete}
        cancelLabel={r.fields.cancel}
        tone="danger"
        busy={pending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
