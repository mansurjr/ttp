// "Check my fit" (spec F21): a visitor starts the demo student; a student goes to their matches.
import Link from "next/link";
import { startDemo } from "@/app/actions";
import { Icon, icons } from "@/components/ui/icons";
import { ut } from "@/content/universities";
import { DemoButton } from "./demo-button";

const e = ut.explorer;

export function FitBanner({ hasStudent }: { hasStudent: boolean }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-info-soft bg-info-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-card text-blue shadow-sm">
          <Icon icon={icons.fit} size={22} />
        </span>
        <div>
          <h2 className="font-display text-lg font-semibold text-navy">{e.fit.title}</h2>
          <p className="mt-0.5 max-w-xl text-sm text-muted">{e.fit.text}</p>
        </div>
      </div>
      {hasStudent ? (
        <Link href="/matches" className="inline-flex shrink-0 items-center justify-center gap-1.5 bg-navy px-5 py-2.5 text-sm text-white">
          {e.ctaLoggedIn}<Icon icon={icons.next} size={15} />
        </Link>
      ) : (
        <form action={startDemo} className="shrink-0">
          <DemoButton pendingText={e.fit.pending}>{e.cta}</DemoButton>
        </form>
      )}
    </div>
  );
}
