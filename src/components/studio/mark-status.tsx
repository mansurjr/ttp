"use client";
// The line under the editor that says what the marked words at the caret are about. Screen readers read it when
// the caret moves onto marked words (aria-live polite). The buttons move between marked words and open the
// comment, so every mark can be reached with the keyboard alone.
import { Button } from "@/components/ui/button";
import { studioUi } from "@/content/studio";
import type { ItemText } from "./item-text";

const m = studioUi.marks;

export function MarkStatus({ caret, hasMarks, onOpen, onStep }: {
  caret: ItemText | null;
  hasMarks: boolean;
  onOpen: () => void;
  onStep: (direction: 1 | -1) => void;
}) {
  return (
    <div className="space-y-2">
      <p aria-live="polite" className="min-h-6 text-sm leading-6 text-ink">
        {caret ? (
          <>
            <span className="font-semibold text-navy">{`${m.tones[caret.tone]}: `}</span>
            {caret.text}
          </>
        ) : null}
      </p>
      {hasMarks || caret ? (
        <div className="flex flex-wrap gap-2">
          {caret ? <Button variant="small" onClick={onOpen}>{m.open}</Button> : null}
          {hasMarks ? (
            <>
              <Button variant="small" onClick={() => onStep(-1)}>{m.previous}</Button>
              <Button variant="small" onClick={() => onStep(1)}>{m.next}</Button>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
