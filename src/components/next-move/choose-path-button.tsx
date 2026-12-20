"use client";
// Saves or removes a Next Best Move path in public.chosen_paths without mutating the student's profile.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { choosePath, removeChosenPath } from "@/app/(app)/next-move/actions";
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON } from "@/components/ui/surface";
import { nm } from "@/content/next-move";

export function ChoosePathControls({
  pathId,
  initialChosen,
  firstSlug,
  firstName,
}: {
  pathId: string;
  initialChosen: boolean;
  firstSlug: string;
  firstName: string;
}) {
  const router = useRouter();
  const [chosen, setChosen] = useState(initialChosen);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onChoose = () => {
    setError(null);
    startTransition(async () => {
      const res = await choosePath(pathId).catch(() => ({ success: false as const, data: null, error: nm.chooseError }));
      if (!res.success) {
        setError(res.error);
        return;
      }
      setChosen(true);
      router.refresh();
    });
  };

  const onRemove = () => {
    setError(null);
    startTransition(async () => {
      const res = await removeChosenPath(pathId).catch(() => ({ success: false as const, data: null, error: nm.chooseError }));
      if (!res.success) {
        setError(res.error);
        return;
      }
      setChosen(false);
      router.refresh();
    });
  };

  return (
    <div className="mt-auto space-y-2 pt-1">
      <div className="flex flex-wrap items-center gap-3">
        {chosen ? (
          <>
            <span role="status" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ok-soft px-4 text-sm font-semibold text-ok">
              <Icon icon={icons.verified} size={16} />
              {nm.chosen}
            </span>
            <Link href={`/universities/${firstSlug}`} className={BUTTON.secondary}>
              {nm.viewUniversity(firstName)} <Icon icon={icons.next} size={14} />
            </Link>
            <Button variant="mutedLink" onClick={onRemove} disabled={pending} className="rounded-full px-3 hover:text-bad hover:no-underline">
              {nm.removeChoice}
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" onClick={onChoose} disabled={pending} aria-busy={pending}>
              {pending ? nm.choosing : nm.choose}
              {pending ? null : <Icon icon={icons.verified} size={15} />}
            </Button>
            <Link href={`/universities/${firstSlug}`} className={BUTTON.secondary}>
              {nm.viewUniversity(firstName)} <Icon icon={icons.next} size={14} />
            </Link>
          </>
        )}
      </div>
      {chosen ? <p className="text-xs text-muted">{nm.chosenProfileUntouched}</p> : null}
      {error ? <p role="alert" className="text-xs font-medium text-bad">{error}</p> : null}
    </div>
  );
}
