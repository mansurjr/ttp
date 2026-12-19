// Landing buttons (spec F1). A visitor with a session sees "Continue". Others build a plan or sign in;
// the demo student is gone (user decision, 19 Dec 2026).
import { Icon, icons } from "@/components/ui/icons";
import Link from "next/link";
import { landingText as text } from "@/content/home";
import { getStudent } from "@/services/student";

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
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link href="/start" className="inline-flex w-full items-center justify-center rounded-lg bg-blue px-5 py-3 text-sm font-semibold text-white hover:bg-blue/90 sm:w-auto">
        {text.mainButton}
      </Link>
      <Link href="/signin" className="inline-flex w-full items-center justify-center rounded-lg border border-line bg-card px-5 py-3 text-sm font-semibold text-navy hover:border-blue hover:text-blue sm:w-auto">
        {text.signIn}
      </Link>
    </div>
  );
}

export function HeroActionsSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row" aria-hidden="true">
      <div className="h-11 w-full rounded-lg bg-line sm:w-56" />
      <div className="h-11 w-full rounded-lg bg-line sm:w-32" />
    </div>
  );
}
