import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("ONE STORY journey authorization", () => {
  it("progress API uses session reader id and CSRF origin checks", () => {
    const route = readFileSync(
      path.join(__dirname, "../../../app/api/one-story/journey/progress/route.ts"),
      "utf8",
    );
    expect(route).toMatch(/getAuthorizedOneStoryReader/);
    expect(route).toMatch(/isTrustedReaderAuthRequest/);
    expect(route).toMatch(/no-store/);
    expect(route).not.toMatch(/body\.readerId|parsed\.data\.readerId/);
  });

  it("bookmarks API never trusts client reader ids", () => {
    const route = readFileSync(
      path.join(__dirname, "../../../app/api/one-story/journey/bookmarks/route.ts"),
      "utf8",
    );
    expect(route).toMatch(/getAuthorizedOneStoryReader/);
    expect(route).not.toMatch(/readerId:\s*parsed/);
  });

  it("does not introduce admin journal surveillance", () => {
    const dash = readFileSync(path.join(__dirname, "dashboard.ts"), "utf8");
    expect(dash).not.toMatch(/requireAdminSession|isAdminRole/);
  });
});
