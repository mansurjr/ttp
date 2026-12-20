"use client";
// The versions of an essay (spec 2.6 "Saving and versions"): every saved version with its date and whether it was
// checked, and how the levels changed ("Version 3: Specific details went from Getting there to Solid."). Levels
// are words, never numbers. Below them: Final, which only the student sets, and Delete (in-app Radix ConfirmDialog).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { markFinal, removeEssay } from "@/app/(app)/studio/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { studioText, studioUi } from "@/content/studio";
import type { EssayDetail, EssayVersionSummary } from "@/services/essays-versions";
import { Note } from "./check-bits";

const v = studioUi.versions;
const e = studioUi.editor;

// UTC on the server and in the browser, so both render the same date.
const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function VersionsList({ versions, current, busy, onOpen }: {
  versions: readonly EssayVersionSummary[];
  /** The version in the editor now, or null. */
  current: number | null;
  busy: boolean;
  onOpen: (number: number) => void;
}) {
  if (!versions.length) return <Note>{v.empty}</Note>;
  return (
    <ol className="space-y-3">
      {[...versions].reverse().map((version) => (
        <li key={version.number} className="rounded-xl bg-page p-4 text-sm leading-6 text-ink">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p>
              <span className="font-semibold text-navy">{v.name(version.number)}</span>
              {" · "}
              <time dateTime={version.savedAt}>{DATE.format(new Date(version.savedAt))}</time>
              {" · "}
              <span className={version.levels ? "text-ok" : "text-muted"}>{version.levels ? v.checked : v.notChecked}</span>
            </p>
            {current === version.number ? (
              <span className="inline-flex min-h-11 items-center font-medium text-muted">{v.inEditor}</span>
            ) : (
              <Button variant="small" disabled={busy} onClick={() => onOpen(version.number)} aria-label={v.openNamed(version.number)}>
                {v.open}
              </Button>
            )}
          </div>
          {version.changes.length ? (
            <ul className="mt-1 space-y-0.5">
              {version.changes.map((c) => {
                const point = studioText.rubric[c.point].name;
                const name = (version.levels?.length ?? 0) > 1 ? `${studioText.answer(c.answer + 1)}, ${point}` : point;
                return <li key={`${c.answer}-${c.point}`}>{studioText.versionChange(version.number, name, studioText.levels[c.from], studioText.levels[c.to])}</li>;
              })}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** Final (only the student sets it, spec 2.6) and Delete (confirmed via ConfirmDialog). */
export function EssayActions({ essayId, status, hasVersion, onMessage }: {
  essayId: string;
  status: EssayDetail["status"];
  hasVersion: boolean;
  onMessage: (text: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const toggleFinal = async () => {
    setBusy(true);
    const res = await markFinal({ essayId, final: status !== "final" });
    setBusy(false);
    if (!res.success) return onMessage(res.error);
    onMessage(res.data.status === "final" ? e.isFinal : studioText.statuses[res.data.status]);
    router.refresh();
  };

  const confirmRemove = async () => {
    setBusy(true);
    const res = await removeEssay(essayId);
    setBusy(false);
    if (!res.success) {
      setConfirmOpen(false);
      return onMessage(res.error);
    }
    setConfirmOpen(false);
    router.push("/studio");
  };

  return (
    <div className="space-y-3">
      {status === "final" ? <p className="text-sm font-medium text-ok">{e.isFinal}</p> : null}
      <div className="flex flex-wrap gap-3">
        {hasVersion ? (
          <Button variant="small" disabled={busy} onClick={toggleFinal} aria-pressed={status === "final"}>
            {e.final}
          </Button>
        ) : null}
        <Button variant="danger" disabled={busy} onClick={() => setConfirmOpen(true)}>
          {e.remove}
        </Button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={e.removeTitle}
        description={e.removeConfirm}
        confirmLabel={e.remove}
        cancelLabel={e.cancel}
        tone="danger"
        busy={busy}
        onConfirm={confirmRemove}
      />
    </div>
  );
}
