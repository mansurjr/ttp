import Link from "next/link";
import { BUTTON, EmptyArt } from "@/components/ui/surface";
import { ut } from "@/content/universities";

export default function UniversityNotFound() {
  return (
    <EmptyArt
      art="magnifier"
      title={ut.page.notFound}
      as="h1"
      eager
      action={<Link href="/universities" className={BUTTON.primary}>{ut.page.back}</Link>}
      className="mx-auto w-full max-w-lg px-8"
    />
  );
}
