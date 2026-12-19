// "Find universities that fit you" (spec F21) for visitors: it opens the Build my plan form.
// Hidden for anyone signed in, who has Matches in the menu already (user decision, 19 Dec 2026).
import Link from "next/link";
import { Art } from "@/components/ui/art";
import { Icon, icons } from "@/components/ui/icons";
import { BUTTON } from "@/components/ui/surface";
import { ut } from "@/content/universities";

const e = ut.explorer;

export function FitBanner() {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-info-soft bg-info-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
      <div className="flex items-center gap-4">
        <Art name="target" size="md" eager className="-my-2" />
        <h2 className="font-display text-lg font-semibold text-navy">{e.fit.title}</h2>
      </div>
      <Link href="/start" className={`${BUTTON.primary} shrink-0 justify-center`}>
        {e.cta}<Icon icon={icons.next} size={15} />
      </Link>
    </div>
  );
}
