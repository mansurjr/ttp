// The JSON job runner of the Studio checks (spec 6.9), taken from the one AI service file (spec 6.6).
// Returns null when the AI provider is not configured so instant checks and checklists still work offline.
import "server-only";
import type { JsonJobRunner } from "./essay-job";
import { aiConfigured, runJsonJob } from "./service";

export function essayRunner(): JsonJobRunner | null {
  return aiConfigured() ? runJsonJob : null;
}
