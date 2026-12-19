// The few university facts an essay check sends to the AI (spec 6.9, 2.6 Facts tab). Pure.
// Only universities with checked data give their programs: the Coach marks every other claim about the university as
// "we cannot confirm this" (spec 2.6), so it must never get facts we did not check (spec 1.6 rule 2, F4).

export interface ProgramRow {
  name: string;
  /** Our own group, for example "computer_science" (programs.major_group). */
  major_group: string | null;
}

/**
 * The program names for the check: none when the university's data is not checked, else the programs in the
 * student's majors first, then the others by name, at most `max`.
 */
export function programsForEssay(input: {
  programs: readonly ProgramRow[];
  checked: boolean;
  majors: readonly (string | null)[];
  max: number;
}): string[] {
  if (!input.checked) return [];
  const majors = input.majors.filter((m): m is string => !!m);
  const rank = (p: ProgramRow) => {
    const i = p.major_group ? majors.indexOf(p.major_group) : -1;
    return i < 0 ? majors.length : i;
  };
  const names = new Set<string>();
  for (const p of [...input.programs].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))) {
    const name = p.name.trim();
    if (name) names.add(name.slice(0, 120));
    if (names.size >= input.max) break;
  }
  return [...names];
}
