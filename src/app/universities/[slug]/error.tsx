"use client";
// Error state for the university page (spec 3.3). No stack traces or SQL reach the visitor (spec 7.5).
import { ErrorState } from "@/components/universities/states";

export default function UniversityError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorState retry={retry} />;
}
