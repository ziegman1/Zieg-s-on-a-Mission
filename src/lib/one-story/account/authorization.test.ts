import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(process.cwd(), "src");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("ONE STORY account API authorization patterns", () => {
  it("profile/session/export/delete routes use trusted origin + session reader id", () => {
    const files = [
      "app/api/one-story/account/profile/route.ts",
      "app/api/one-story/account/sessions/route.ts",
      "app/api/one-story/account/email-change/route.ts",
      "app/api/one-story/account/export/journal/route.ts",
      "app/api/one-story/account/export/data/route.ts",
      "app/api/one-story/account/delete/route.ts",
    ];
    for (const f of files) {
      const src = read(f);
      expect(src).toContain("isTrustedReaderAuthRequest");
      expect(src).toContain("getAuthorizedOneStoryReader");
      expect(src).toContain("private, no-store");
      expect(src).toContain("isOneStoryAccountManagementEnabled");
    }
  });

  it("preview account APIs require admin and force mock", () => {
    const files = [
      "app/api/one-story/account/preview/profile/route.ts",
      "app/api/one-story/account/preview/sessions/route.ts",
      "app/api/one-story/account/preview/export/journal/route.ts",
      "app/api/one-story/account/preview/delete/route.ts",
    ];
    for (const f of files) {
      const src = read(f);
      expect(src).toContain("requireAdminSession");
      expect(src).toMatch(/forceMock:\s*true|simulated/);
    }
  });

  it("journal FK audit note: devotionId is not a cascading FK", () => {
    const schema = readFileSync(join(process.cwd(), "prisma/schema.prisma"), "utf8");
    const journalBlock = schema.slice(
      schema.indexOf("model OneStoryJournalEntry"),
      schema.indexOf("model OneStoryReaderProgress"),
    );
    expect(journalBlock).toContain("devotionId");
    expect(journalBlock).not.toContain("OneStoryDevotion");
    expect(journalBlock).toContain("onDelete: Cascade"); // reader cascade only
  });

  it("allows standalone verify-email path", () => {
    const site = read("lib/one-story/site.ts");
    expect(site).toContain('"/account/verify-email"');
    expect(site).toContain('"/one-story/account/verify-email"');
  });
});
