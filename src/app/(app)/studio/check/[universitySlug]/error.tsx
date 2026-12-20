"use client";
// Error state of the Application Check (spec 3.3). No stack trace, SQL or key reaches the student (spec 7.5).
import Link from "next/link";
import { STUDIO_PATHS } from "@/components/studio/application-check-hrefs";
import { Button } from "@/components/ui/button";
import { BUTTON, EmptyArt } from "@/components/ui/surface";
import { applicationCheckText as a } from "@/content/application-check";

export default function ApplicationCheckError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto w-full max-w-lg">
      <EmptyArt
        art="clipboard"
        title={a.error}
        as="h1"
        action={
          <>
            <Button variant="primary" onClick={() => retry()}>{a.retry}</Button>
            <Link href={STUDIO_PATHS.list} className={`${BUTTON.secondary} min-h-11`}>{a.back}</Link>
          </>
        }
      />
    </div>
  );
}
