// Reads the Explorer's URL (spec F21). Kept apart from explorer.ts so that Zod never reaches the browser:
// only the server page imports this file. Pure: search params in, filters out.
import { z } from "zod";
import { EXPLORER } from "@/config/settings";
import { SORTS, type ExplorerFilters, type NumberRange } from "./explorer";

const MAX_PAGE = 10_000;
const first = (value: unknown) => (Array.isArray(value) ? value[0] : value);
/** Each parameter on its own: a bad value is dropped, the others still work. */
const param = <T extends z.ZodType>(schema: T) => z.preprocess(first, schema.optional()).catch(undefined);
const numberText = z.string().regex(/^-?\d{1,7}(\.\d{1,4})?$/).transform(Number);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

const Params = z.object({
  q: param(z.string().transform((s) => s.trim().slice(0, EXPLORER.searchMaxLength))),
  sort: param(z.enum(SORTS)),
  // Only the shape here; withKnownOptions (explorer.ts) then drops a code the data does not have.
  country: param(z.string().regex(/^[A-Za-z]{2}$/).transform((s) => s.toUpperCase())),
  major: param(z.string().regex(/^[a-z_]{1,40}$/)),
  // Only "optional" is read: old links with sat=required or type=public still open the list (user decision, 19 Dec 2026).
  sat: param(z.literal("optional")),
  admitMin: param(numberText),
  admitMax: param(numberText),
  satMin: param(numberText),
  satMax: param(numberText),
  tuitionMax: param(numberText),
  closing: param(z.literal("1")),
  funding: param(z.literal("1")),
  page: param(z.string().regex(/^-?\d{1,9}$/).transform(Number)),
});

function range(min: number | undefined, max: number | undefined, bounds: NumberRange): NumberRange {
  const low = clamp(min ?? bounds.min, bounds.min, bounds.max);
  const high = clamp(max ?? bounds.max, bounds.min, bounds.max);
  return low <= high ? { min: low, max: high } : { min: high, max: low };
}

/** Search params come from the URL, so every value is checked (AGENTS.md: validate at the boundary). */
export function parseFilters(searchParams: Record<string, string | string[] | undefined>): ExplorerFilters {
  const p = Params.parse(searchParams);
  const tuition = p.tuitionMax == null ? null : clamp(p.tuitionMax, EXPLORER.tuitionUsd.min, EXPLORER.tuitionUsd.max);
  return {
    q: p.q ?? "",
    country: p.country ?? null,
    major: p.major ?? null,
    satOptional: p.sat === "optional",
    admit: range(p.admitMin, p.admitMax, EXPLORER.admitPercent),
    sat: range(p.satMin, p.satMax, EXPLORER.sat),
    tuitionMax: tuition != null && tuition < EXPLORER.tuitionUsd.max ? tuition : null,
    closingSoon: p.closing === "1",
    bestFunding: p.funding === "1",
    sort: p.sort ?? null,
    page: clamp(p.page ?? 1, 1, MAX_PAGE),
  };
}
