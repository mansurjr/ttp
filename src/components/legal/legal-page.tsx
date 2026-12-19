// One plain reading page for the privacy policy and the terms.
import type { LegalDoc } from "@/content/legal";

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:py-20">
      <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">{doc.title}</h1>
      <p className="mt-3 text-base text-muted-foreground">{doc.updated}</p>
      <p className="mt-8 text-lg leading-8 text-foreground">{doc.intro}</p>
      {doc.sections.map((section) => (
        <section key={section.heading} className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">{section.heading}</h2>
          {section.paragraphs.map((text) => (
            <p key={text} className="mt-4 text-[17px] leading-8 text-muted-foreground">
              {text}
            </p>
          ))}
          {section.points && (
            <ul className="mt-4 list-disc space-y-3 pl-6 text-[17px] leading-8 text-muted-foreground">
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}
