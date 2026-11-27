import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(process.cwd(), "src");

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("ONE STORY delivery authorization patterns", () => {
  it("cron route fails closed and requires CRON_SECRET", () => {
    const src = read("app/api/cron/one-story-daily-delivery/route.ts");
    expect(src).toContain("authorizeCronRequest");
    expect(src).toContain("isOneStoryDailyDeliveryEnabled");
    expect(src).toContain("delivery_disabled");
  });

  it("webhook verifies raw-body signatures", () => {
    const src = read("app/api/one-story/webhooks/resend/route.ts");
    expect(src).toContain("verifyResendWebhookSignature");
    expect(src).toContain("req.text()");
  });

  it("preview run requires admin and forceMock", () => {
    const src = read("app/api/one-story/delivery/preview/run/route.ts");
    expect(src).toContain("requireAdminSession");
    expect(src).toContain("forceMock: true");
  });

  it("admin delivery page does not expose journal content", () => {
    const src = read("app/admin/one-story/delivery/page.tsx");
    expect(src).toContain("requireAdminSession");
    expect(src).not.toMatch(/journalEntries|plaintext|myResponse/);
    expect(src).toMatch(/Accepted today \(provider\)|provider acceptance/i);
  });

  it("delivery ledger has uniqueness and no devotion FK cascade", () => {
    const schema = readFileSync(join(process.cwd(), "prisma/schema.prisma"), "utf8");
    const block = schema.slice(
      schema.indexOf("model OneStoryDevotionalDelivery"),
      schema.indexOf("model OneStoryDeliverySchedulerRun"),
    );
    expect(block).toContain("@@unique([subscriptionId, dayNumber])");
    expect(block).toContain("idempotencyKey");
    expect(block).toContain("devotionId");
    expect(block).not.toMatch(/OneStoryDevotion\s+@relation|references:\s*\[id\].*one_story_devotions/i);
    expect(block).toContain("subscription OneStorySubscription");
  });

  it("does not register production cron in vercel.json during 5B", () => {
    const vercel = readFileSync(join(process.cwd(), "vercel.json"), "utf8");
    expect(vercel).not.toContain("one-story-daily-delivery");
  });

  it("email design preview API requires admin and never sends mail", () => {
    const src = read("app/api/admin/one-story/email-preview/route.ts");
    expect(src).toContain("requireAdminSession");
    expect(src).toContain("Never sends mail");
    expect(src).not.toMatch(/resend\.emails\.send|sendOneStoryDevotionEmail/);
  });
});
