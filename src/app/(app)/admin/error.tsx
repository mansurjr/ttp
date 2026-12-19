"use client";
// Error state for the admin panel (spec 3.3). No stack traces or database text reach the page (spec 7.5).
import { Icon, icons } from "@/components/ui/icons";
import { adminText } from "@/content/admin";
import { t } from "@/content/en";

export default function AdminError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-3xl border border-line bg-card px-6 py-12 text-center shadow-sm">
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-warn-soft text-warn">
        <Icon icon={icons.warning} size={24} />
      </span>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold text-navy">{adminText.error.title}</h1>
        <p className="text-sm text-muted" role="alert">{t.errors.generic}</p>
      </div>
      <button type="button" onClick={() => retry()} className="cursor-pointer rounded-full bg-blue px-6 py-2.5 text-sm text-white">
        {adminText.error.retry}
      </button>
    </section>
  );
}
