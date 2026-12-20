"use client";
// Error state for My Profile (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/surface";
import { profileText as p } from "@/content/profile";

export default function ProfileError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Panel className="mx-auto max-w-lg px-8 py-10 text-center">
      <h1 className="font-display text-xl font-semibold text-navy">{p.error.title}</h1>
      <p className="mt-2 text-sm text-muted" role="alert">{p.error.text}</p>
      <Button variant="primary" onClick={() => retry()} className="mt-6">
        {p.error.retry}
      </Button>
    </Panel>
  );
}
