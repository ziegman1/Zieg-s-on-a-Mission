import { describe, expect, it } from "vitest";
import {
  computePartProgress,
  selectNextIncompleteDevotion,
} from "./next-incomplete";
import type { PublishedCatalogDevotion } from "./types";

const catalog: PublishedCatalogDevotion[] = [
  {
    id: "d1",
    dayNumber: 1,
    title: "One",
    partId: "p1",
    partNumber: 1,
    partTitle: "Part A",
    partSlug: "a",
  },
  {
    id: "d2",
    dayNumber: 2,
    title: "Two",
    partId: "p1",
    partNumber: 1,
    partTitle: "Part A",
    partSlug: "a",
  },
  {
    id: "d3",
    dayNumber: 3,
    title: "Three",
    partId: "p2",
    partNumber: 2,
    partTitle: "Part B",
    partSlug: "b",
  },
];

describe("Continue My Journey selection", () => {
  it("returns the first published devotion for a new reader", () => {
    const next = selectNextIncompleteDevotion(catalog, new Set());
    expect(next?.devotionId).toBe("d1");
  });

  it("skips completed days and respects out-of-order completion", () => {
    const next = selectNextIncompleteDevotion(catalog, new Set(["d3"]));
    expect(next?.devotionId).toBe("d1");
  });

  it("advances past contiguous completions", () => {
    const next = selectNextIncompleteDevotion(catalog, new Set(["d1", "d2"]));
    expect(next?.devotionId).toBe("d3");
  });

  it("returns null when all published content is complete", () => {
    expect(
      selectNextIncompleteDevotion(catalog, new Set(["d1", "d2", "d3"])),
    ).toBeNull();
  });

  it("computes part progress from published catalog only", () => {
    const parts = computePartProgress(catalog, new Set(["d1", "d3"]));
    expect(parts).toEqual([
      {
        partId: "p1",
        partNumber: 1,
        partTitle: "Part A",
        partSlug: "a",
        publishedCount: 2,
        completedCount: 1,
      },
      {
        partId: "p2",
        partNumber: 2,
        partTitle: "Part B",
        partSlug: "b",
        publishedCount: 1,
        completedCount: 1,
      },
    ]);
  });
});
