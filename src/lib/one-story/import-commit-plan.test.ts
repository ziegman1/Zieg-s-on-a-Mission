import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  allocateUniqueSlugs,
  findDuplicateDayNumbers,
  mapOneStoryImportError,
  planDraftCreates,
} from "./import-commit-plan";
import type { ParsedImportDevotion } from "./import-parse";

function fakeDevotion(dayNumber: number, title = `Day ${dayNumber}`): ParsedImportDevotion {
  return {
    dayNumber,
    title,
    lyrics: "lyric",
    thought: "thought",
    scriptureRaw: "**John 1:1**\nIn the beginning",
    scripture: [{ reference: "John 1:1", text: "In the beginning", order: 1 }],
    reflection: "reflection",
    response: "response",
    prayer: "prayer",
    unrecognizedSections: [],
    missingRequired: [],
    sourceStartLine: 1,
  };
}

describe("findDuplicateDayNumbers", () => {
  it("returns empty when all days are unique", () => {
    expect(findDuplicateDayNumbers([1, 2, 3])).toEqual([]);
  });

  it("returns sorted unique duplicates", () => {
    expect(findDuplicateDayNumbers([3, 1, 2, 1, 3, 3])).toEqual([1, 3]);
  });
});

describe("allocateUniqueSlugs", () => {
  it("avoids reserved slugs and batch collisions", () => {
    const reserved = new Set(["day-001-alpha"]);
    const slugs = allocateUniqueSlugs(
      [
        { dayNumber: 1, title: "Alpha" },
        { dayNumber: 1, title: "Alpha" },
      ],
      reserved,
    );
    expect(slugs[0]).toBe("day-001-alpha-1");
    expect(slugs[1]).toBe("day-001-alpha-2");
  });
});

describe("planDraftCreates", () => {
  it("plans 100 draft creates with DRAFT status and unique slugs", () => {
    const devotions = Array.from({ length: 100 }, (_, i) =>
      fakeDevotion(i + 1, `Title ${i + 1}`),
    );
    const { toCreate, skipped } = planDraftCreates({
      partId: "part-1",
      devotions,
      existingDayNumbers: new Set(),
      reservedSlugs: new Set(),
      allowUnrecognized: false,
    });
    expect(skipped).toHaveLength(0);
    expect(toCreate).toHaveLength(100);
    expect(new Set(toCreate.map((r) => r.slug)).size).toBe(100);
    expect(toCreate.every((r) => r.status === "DRAFT")).toBe(true);
    expect(toCreate.every((r) => r.partId === "part-1")).toBe(true);
  });

  it("skips existing day numbers without overwriting", () => {
    const { toCreate, skipped } = planDraftCreates({
      partId: "part-1",
      devotions: [fakeDevotion(1), fakeDevotion(2)],
      existingDayNumbers: new Set([1]),
      reservedSlugs: new Set(),
      allowUnrecognized: false,
    });
    expect(toCreate.map((r) => r.dayNumber)).toEqual([2]);
    expect(skipped).toEqual([
      { dayNumber: 1, reason: "Day number already exists — will not overwrite." },
    ]);
  });
});

describe("mapOneStoryImportError", () => {
  it("maps transaction-not-found to a friendly message", () => {
    const msg = mapOneStoryImportError(
      new Error(
        "Invalid `prisma.oneStoryDevotion.findUnique()` invocation: Transaction API error: Transaction not found.",
      ),
    );
    expect(msg).not.toMatch(/findUnique/i);
    expect(msg).toMatch(/timed out/i);
    expect(msg).toMatch(/No devotion drafts were saved/i);
  });

  it("preserves short domain errors", () => {
    expect(mapOneStoryImportError(new Error("Select a part or allow creating a part from the Markdown hint."))).toBe(
      "Select a part or allow creating a part from the Markdown hint.",
    );
  });
});

describe("commitOneStoryImport bulk path (mocked prisma)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it("imports 120 drafts with a single createMany inside one transaction", async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 120 });
    const findManyTx = vi
      .fn()
      .mockResolvedValueOnce([]) // race check
      .mockResolvedValueOnce(
        Array.from({ length: 120 }, (_, i) => ({
          id: `id-${i + 1}`,
          dayNumber: i + 1,
        })),
      );

    const tx = {
      oneStoryDevotion: {
        findMany: findManyTx,
        createMany,
      },
    };

    const transaction = vi.fn(async (fn: (client: typeof tx) => Promise<string[]>) => fn(tx));
    const getPartById = vi.fn().mockResolvedValue({
      id: "part-1",
      partNumber: 1,
      title: "WHERE ARE YOU?",
    });

    vi.doMock("@/lib/db", () => ({
      prisma: {
        oneStoryDevotion: {
          findMany: vi
            .fn()
            .mockResolvedValueOnce([]) // existing days
            .mockResolvedValueOnce([]), // existing slugs
        },
        $transaction: transaction,
      },
    }));
    vi.doMock("./db", () => ({
      createPart: vi.fn(),
      getPartById,
      updateDevotion: vi.fn(),
    }));

    const { commitOneStoryImport } = await import("./import-commit");
    const parsed = {
      partHint: null,
      leadingUnrecognized: [] as string[],
      trailingUnrecognized: [] as string[],
      devotions: Array.from({ length: 120 }, (_, i) => fakeDevotion(i + 1, `Title ${i + 1}`)),
    };

    const result = await commitOneStoryImport(parsed, {
      partId: "part-1",
      createPartFromHint: false,
      publishAfterImport: false,
      allowUnrecognized: false,
    });

    expect(result.createdIds).toHaveLength(120);
    expect(result.skipped).toHaveLength(0);
    expect(createMany).toHaveBeenCalledTimes(1);
    expect(createMany.mock.calls[0]![0].data).toHaveLength(120);
    expect(createMany.mock.calls[0]![0].data.every((r: { status: string }) => r.status === "DRAFT")).toBe(
      true,
    );
    expect(transaction).toHaveBeenCalledTimes(1);
    const firstCall = transaction.mock.calls[0] as unknown as unknown[];
    expect(firstCall[1]).toMatchObject({ timeout: 60_000 });
    // No per-row findUnique inside the transaction
    expect(Object.keys(tx.oneStoryDevotion)).not.toContain("findUnique");
    expect(Object.keys(tx.oneStoryDevotion)).not.toContain("create");
  });

  it("rejects duplicate day numbers in the file before any writes", async () => {
    const transaction = vi.fn();
    vi.doMock("@/lib/db", () => ({
      prisma: {
        oneStoryDevotion: { findMany: vi.fn() },
        $transaction: transaction,
      },
    }));
    vi.doMock("./db", () => ({
      createPart: vi.fn(),
      getPartById: vi.fn().mockResolvedValue({ id: "part-1" }),
      updateDevotion: vi.fn(),
    }));

    const { commitOneStoryImport } = await import("./import-commit");
    await expect(
      commitOneStoryImport(
        {
          partHint: null,
          leadingUnrecognized: [],
          trailingUnrecognized: [],
          devotions: [fakeDevotion(1, "A"), fakeDevotion(1, "B")],
        },
        {
          partId: "part-1",
          createPartFromHint: false,
          publishAfterImport: false,
          allowUnrecognized: false,
        },
      ),
    ).rejects.toThrow(/duplicate day number/i);

    expect(transaction).not.toHaveBeenCalled();
  });
});
