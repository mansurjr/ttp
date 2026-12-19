"use client";
// Error state for the Explorer (spec 3.3). No stack traces or SQL reach the visitor (spec 7.5).
import { ErrorState } from "@/components/universities/states";

export default function ExplorerError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorState retry={retry} />;
}
