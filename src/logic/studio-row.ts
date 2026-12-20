// One essay of the Essay Studio list (spec 2.6 Part 1): finding its row for the editor page, a row for an essay the
// student starts on their own (a scholarship essay, an extra essay), and the kinds the student may choose. Pure.
import { ESSAY_KINDS, answerCount, kindAllowedForPart, type EssayKind } from "./essay-kinds";
import { UCAS_SOURCE, publishedLimit, type EssayListGroup, type EssayListRow } from "./studio-list";

export interface StudioRowRef {
  group: EssayListGroup;
  row: EssayListRow;
}

export type RowQuery = { essayId: string } | { partId: string; slot: number };

/** The row of a saved essay, or of a part's slot (the first row with that part and slot). */
export function findEssayRow(groups: readonly EssayListGroup[], query: RowQuery): StudioRowRef | null {
  for (const group of groups) {
    const row = group.rows.find((r) => ("essayId" in query ? r.essayId === query.essayId : r.partId === query.partId && r.slot === query.slot));
    if (row) return { group, row };
  }
  return null;
}

/** The row of a new essay the student adds: no part, so no published limit (the student enters it, spec 5.6). */
export function ownEssayRow(kind: EssayKind, universityId: string | null): EssayListRow {
  const limit = publishedLimit(kind, null);
  return {
    key: `own:${kind}:${universityId ?? "none"}`,
    essayId: null,
    partId: null,
    slot: 1,
    kind,
    focus: "other",
    title: null,
    requirement: "own",
    partCount: null,
    limit,
    publishedLimit: limit,
    source: kind === "ucas" ? UCAS_SOURCE : null,
    topics: [],
    status: "not_started",
    progress: null,
    answers: answerCount(kind),
  };
}

/**
 * The kinds the student may give this essay. A part allows its own kind (a personal statement may be called a
 * statement of purpose, spec 5.6); an own essay allows every kind with the same number of answers, so the editor
 * keeps its boxes.
 */
export function kindsForRow(row: Pick<EssayListRow, "kind" | "requirement">): EssayKind[] {
  const answers = answerCount(row.kind);
  if (row.requirement === "own") return ESSAY_KINDS.filter((k) => answerCount(k) === answers);
  const partKind: EssayKind = row.kind === "statement_of_purpose" ? "personal_statement" : row.kind;
  return ESSAY_KINDS.filter((k) => kindAllowedForPart(partKind, k));
}

/** The key of the unsaved draft in this browser (owner decision: autosave in the browser only, never the server). */
export function draftStorageKey(row: Pick<EssayListRow, "essayId" | "partId" | "slot" | "kind">, universityId: string | null): string {
  if (row.essayId) return `ttp-studio-draft:essay:${row.essayId}`;
  if (row.partId) return `ttp-studio-draft:part:${row.partId}:${row.slot}`;
  return `ttp-studio-draft:own:${row.kind}:${universityId ?? "none"}`;
}
