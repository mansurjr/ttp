// Where the Application Check links go (spec 3.1 Studio addresses). One place, so a Studio address that changes is
// changed here only. The activity list has no page yet (Activities Helper, spec 2.6 Part 2), so it gets no link.
import type { LineLink } from "@/logic/application-check";

export const STUDIO_PATHS = {
  list: "/studio",
  check: (universitySlug: string) => `/studio/check/${encodeURIComponent(universitySlug)}`,
  essay: (essayId: string) => `/studio/essays/${encodeURIComponent(essayId)}`,
  /** An essay that is not started yet: the editor opens empty for this "What you must send" part and slot. */
  newEssay: (partId: string, slot: number) => `/studio/essays/new?part=${encodeURIComponent(partId)}&slot=${slot}`,
} as const;

/** The address of a line's link, or null when that place has no page yet. */
export function lineHref(link: LineLink, universitySlug: string): string | null {
  switch (link.to) {
    case "essay":
      if (link.essayId) return STUDIO_PATHS.essay(link.essayId);
      return link.partId ? STUDIO_PATHS.newEssay(link.partId, link.slot) : STUDIO_PATHS.list;
    case "profile":
      return "/profile";
    case "university":
      return `/universities/${encodeURIComponent(universitySlug)}#${link.section}`;
    case "activities":
      return null;
  }
}
