// Shown on student pages when there is no student yet, instead of a silent redirect.
import { startDemo } from "@/app/actions";
import { Icon, icons } from "@/components/ui/icons";
import { t } from "@/content/en";

export function StartDemoPrompt({ page }: { page: string }) {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-5 rounded-2xl border border-line bg-card px-6 py-12 text-center shadow-sm">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-info-soft text-blue">
        <Icon icon={icons.matches} size={24} />
      </span>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold text-navy">{t.startDemo.title(page)}</h1>
        <p className="text-sm text-muted">{t.startDemo.body}</p>
      </div>
      <form action={startDemo}>
        <button type="submit" className="bg-blue px-6 py-2.5 text-sm text-white">
          {t.startDemo.button}
        </button>
      </form>
      <p className="text-xs text-muted">{t.startDemo.note}</p>
    </section>
  );
}
