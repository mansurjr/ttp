// Shown on student pages when there is no student yet, instead of a silent redirect.
import { startDemo } from "@/app/actions";
import { Art } from "@/components/ui/art";
import { t } from "@/content/en";

export function StartDemoPrompt({ page }: { page: string }) {
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-3xl bg-linear-to-br from-info-soft via-card to-blue/10 px-6 py-12 text-center shadow-sm ring-1 ring-line/60">
      <Art name="cap" size="xl" eager />
      <h1 className="font-display text-2xl font-semibold text-navy">{t.startDemo.title(page)}</h1>
      <form action={startDemo}>
        <button type="submit" className="bg-blue px-6 py-2.5 text-sm text-white">
          {t.startDemo.button}
        </button>
      </form>
    </section>
  );
}
