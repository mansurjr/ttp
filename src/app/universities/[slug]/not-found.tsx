import Link from "next/link";
import { BUTTON, Panel } from "@/components/ui/surface";
import { ut } from "@/content/universities";

export default function UniversityNotFound() {
  return (
    <Panel className="mx-auto flex max-w-lg flex-col items-center gap-5 px-8 py-10 text-center">
      <p className="text-sm text-ink">{ut.page.notFound}</p>
      <Link href="/universities" className={BUTTON.primary}>{ut.page.back}</Link>
    </Panel>
  );
}
