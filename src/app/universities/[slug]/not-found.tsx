import Link from "next/link";
import { ut } from "@/content/universities";

export default function UniversityNotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-xl border border-line bg-card p-8 text-center shadow-sm">
      <p className="text-sm text-ink">{ut.page.notFound}</p>
      <Link href="/universities" className="rounded-lg bg-blue px-5 py-2.5 text-sm font-medium text-white hover:bg-blue/90">{ut.page.back}</Link>
    </div>
  );
}
