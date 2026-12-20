// No university with this address (spec 3.3).
import Link from "next/link";
import { STUDIO_PATHS } from "@/components/studio/application-check-hrefs";
import { BUTTON, EmptyArt } from "@/components/ui/surface";
import { applicationCheckText as a } from "@/content/application-check";

export default function ApplicationCheckNotFound() {
  return (
    <EmptyArt
      art="magnifier"
      title={a.notFound}
      as="h1"
      eager
      action={<Link href={STUDIO_PATHS.list} className={`${BUTTON.primary} min-h-11`}>{a.back}</Link>}
      className="mx-auto w-full max-w-lg px-8"
    />
  );
}
