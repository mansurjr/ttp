// Landing buttons (spec F1). A visitor with a session sees "Continue" instead of the demo buttons.
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { startDemo } from "@/app/actions";
import { landingText as text } from "@/content/home";
import { getStudent } from "@/services/student";
import { PendingButton } from "./pending-button";

export async function HeroActions() {
  const student = await getStudent();

  if (student) {
    return (
      <div className="flex flex-col gap-2">
        <Link
          href="/dashboard"
          className="inline-flex w-full items-center justify-center rounded-lg bg-blue px-5 py-3 text-sm font-semibold text-white hover:bg-blue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue sm:w-auto sm:self-start"
        >
          {text.continueButton} <Icon icon={icons.next} size={14} />
        </Link>
        <p className="text-sm text-muted">{text.continueNote}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/start" className="inline-flex w-full items-center justify-center rounded-lg bg-blue px-5 py-3 text-sm font-semibold text-white hover:bg-blue/90 sm:w-auto">
          {text.mainButton}
        </Link>
        <form action={startDemo}>
          <PendingButton pendingText={text.starting} variant="secondary">
            {text.demoButton}
          </PendingButton>
        </form>
      </div>
      <p className="text-sm text-muted">
        {text.demoNote} {text.noSignUp}
      </p>
    </div>
  );
}

export function HeroActionsSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row" aria-hidden="true">
      <div className="h-11 w-full animate-pulse rounded-lg bg-line sm:w-56" />
      <div className="h-11 w-full animate-pulse rounded-lg bg-line sm:w-52" />
    </div>
  );
}
