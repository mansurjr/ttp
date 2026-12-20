"use client";
// Error state for Account (spec 3.3). No stack traces or database text reach the student (spec 7.5).
import { Button } from "@/components/ui/button";
import { Icon, icons } from "@/components/ui/icons";
import { accountText } from "@/content/account";

export default function AccountError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-[10px] border border-line bg-card px-6 py-12 text-center">
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-warn-soft text-warn">
        <Icon icon={icons.warning} size={24} />
      </span>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold text-navy">{accountText.error.title}</h1>
        <p className="text-sm text-muted" role="alert">{accountText.errors.generic}</p>
      </div>
      <Button variant="primary" onClick={() => retry()} className="px-6">
        {accountText.error.retry}
      </Button>
    </section>
  );
}
