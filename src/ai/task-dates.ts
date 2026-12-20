// Dates for suggested tasks (spec F10). Pure code: the AI never makes a date.
const DAY_MS = 86_400_000;

/** The day `days` before the deadline. If that day has passed, the task is dated today and marked Urgent. */
export function countBack(deadline: string, days: number, today: string): { due: string; urgent: boolean } {
  const due = new Date(Date.parse(`${deadline}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
  return due < today ? { due: today, urgent: true } : { due, urgent: false };
}

/** "The Hong Kong University of Science and Technology (HKUST)" → "HKUST", so task titles stay short. */
export function shortName(name: string): string {
  return name.match(/\(([^)]+)\)\s*$/)?.[1] ?? name;
}

/** Deterministic key for idempotent saving and restoring Add / No thanks decisions across reloads. */
export function taskProposalKey(universityId: string | null, title: string): string {
  const cleanTitle = title.trim().toLowerCase().replace(/\s+/g, " ");
  return `${universityId ?? "general"}:${cleanTitle}`.slice(0, 200);
}
