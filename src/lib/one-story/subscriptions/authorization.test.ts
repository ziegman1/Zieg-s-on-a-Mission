import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(process.cwd(), "src");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("ONE STORY subscription authorization patterns", () => {
  it("public mutate routes require trusted origin and feature flag", () => {
    for (const f of [
      "app/api/one-story/subscribe/request/route.ts",
      "app/api/one-story/subscribe/confirm/route.ts",
      "app/api/one-story/subscribe/manage/route.ts",
    ]) {
      const src = read(f);
      expect(src).toContain("isTrustedReaderAuthRequest");
      expect(src).toContain("isOneStorySubscriptionsEnabled");
      expect(src).toContain("private, no-store");
    }
  });

  it("confirm is POST-only activation (scanner-safe)", () => {
    const confirmApi = read("app/api/one-story/subscribe/confirm/route.ts");
    expect(confirmApi).toContain("export async function POST");
    expect(confirmApi).not.toMatch(/export async function GET/);
    const confirmPage = read(
      "app/(one-story-publication)/one-story/subscribe/confirm/page.tsx",
    );
    expect(confirmPage).toContain("OneStorySubscribeConfirmForm");
    expect(confirmPage).toContain("no-referrer");
  });

  it("preview APIs require admin and force mock", () => {
    for (const f of [
      "app/api/one-story/subscribe/preview/request/route.ts",
      "app/api/one-story/subscribe/preview/confirm/route.ts",
      "app/api/one-story/subscribe/preview/manage/route.ts",
    ]) {
      const src = read(f);
      expect(src).toContain("requireAdminSession");
      expect(src).toMatch(/forceMock:\s*true|simulated/);
    }
  });

  it("subscription model is not linked to OneStoryReader", () => {
    const schema = readFileSync(join(process.cwd(), "prisma/schema.prisma"), "utf8");
    const block = schema.slice(
      schema.indexOf("model OneStorySubscription"),
      schema.indexOf("model OneStorySubscriptionConfirmChallenge"),
    );
    expect(block).not.toContain("OneStoryReader");
    expect(block).toContain("nextDayNumber");
    expect(block).toContain("consentWording");
  });

  it("admin subscriptions page forbids journal surveillance and silent reactivation copy", () => {
    const page = read("app/admin/one-story/subscriptions/page.tsx");
    expect(page).toContain("requireAdminSession");
    expect(page).toMatch(/silently reactivate|silent reactivation/i);
    expect(page).not.toMatch(/journalEntries|plaintext|myResponse/);
  });
});
