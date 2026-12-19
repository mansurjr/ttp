import { describe, expect, it } from "vitest";
import type { OpportunityPath } from "@/logic/opportunities";
import { pathsWithGain } from "./describe";

const path = (id: string, opensNothing: boolean) => ({ id, opensNothing }) as OpportunityPath;

describe("pathsWithGain", () => {
  it("hides cards that open nothing and keeps the order", () => {
    const paths = [path("a", false), path("b", true), path("c", false)];
    expect(pathsWithGain(paths).map((p) => p.id)).toEqual(["a", "c"]);
  });

  it("returns an empty list when no change opens anything", () => {
    expect(pathsWithGain([path("a", true)])).toEqual([]);
  });
});
