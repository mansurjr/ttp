"use client";
// Start an essay that is not on the university's automatic list (e.g. a scholarship essay or statement of purpose).
// Uses the shared Radix Select and Button components instead of native browser <select>/<button>.
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Panel } from "@/components/ui/surface";
import { studioText, studioUi } from "@/content/studio";
import { ESSAY_KINDS, type EssayKind } from "@/logic/essay-kinds";
import type { EssayListGroup } from "@/logic/studio-list";

const l = studioUi.list;
const NO_UNIVERSITY = "__none__";

export function NewEssayForm({ groups }: { groups: readonly EssayListGroup[] }) {
  const router = useRouter();
  const universities = groups.flatMap((g) => (g.university ? [g.university] : []));
  const [kind, setKind] = useState<EssayKind>("scholarship");
  const [university, setUniversity] = useState<string>(NO_UNIVERSITY);

  const kindOptions = ESSAY_KINDS.map((k) => ({ value: k, label: studioText.kinds[k] }));
  const universityOptions = [
    { value: NO_UNIVERSITY, label: l.add.none },
    ...universities.map((u) => ({ value: u.id, label: u.name })),
  ];

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams({ kind });
    if (university !== NO_UNIVERSITY) params.set("university", university);
    router.push(`/studio/essays/new?${params.toString()}`);
  };

  return (
    <Panel labelledBy="studio-new-essay" className="space-y-4">
      <h2 id="studio-new-essay" className="font-display text-xl font-semibold text-navy">{l.add.title}</h2>
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Select
          id="studio-new-kind"
          label={l.add.kind}
          value={kind}
          options={kindOptions}
          onChange={(next) => setKind(next as EssayKind)}
        />
        <Select
          id="studio-new-university"
          label={l.add.university}
          value={university}
          options={universityOptions}
          onChange={setUniversity}
        />
        <Button type="submit" variant="primary">{l.add.submit}</Button>
      </form>
    </Panel>
  );
}
