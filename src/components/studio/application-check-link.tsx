// "Check my application" for one university (spec 2.6 Part 4: "One button on each university"). A drop-in for each
// university group of the Studio list, and for any other place that names one university:
//   <ApplicationCheckLink slug={group.university.slug} name={group.university.name} />
// The visible words stay in the accessible name, and the name of the university is added (WCAG 2.5.3, 2.4.4).
// Works in Server and Client Components. At least 44 px tall on every screen.
import Link from "next/link";
import { Icon, icons } from "@/components/ui/icons";
import { applicationCheckText as a } from "@/content/application-check";
import { STUDIO_PATHS } from "./application-check-hrefs";

export function ApplicationCheckLink({ slug, name, className = "" }: { slug: string; name: string; className?: string }) {
  return (
    <Link
      href={STUDIO_PATHS.check(slug)}
      aria-label={a.link.aria(name)}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-card px-4 text-sm font-medium text-navy transition-colors duration-200 hover:border-blue hover:text-blue ${className}`}
    >
      <Icon icon={icons.verified} size={16} />
      {a.link.label}
    </Link>
  );
}
