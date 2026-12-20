// An essay that does not exist, or belongs to someone else (RLS shows only the student's own rows).
import Link from "next/link";
import { BUTTON, EmptyArt } from "@/components/ui/surface";
import { studioUi } from "@/content/studio";

export default function EssayNotFound() {
  return <EmptyArt art="clipboard" as="h1" eager title={studioUi.notFound.title} action={<Link href="/studio" className={BUTTON.primary}>{studioUi.notFound.back}</Link>} />;
}
