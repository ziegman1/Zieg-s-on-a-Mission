import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("ONE STORY journal authorization boundaries", () => {
  it("API derives reader from session helpers — never trusts client readerId body fields", () => {
    const route = readFileSync(
      path.join(__dirname, "../../../app/api/one-story/journal/[devotionId]/route.ts"),
      "utf8",
    );
    expect(route).toMatch(/getAuthorizedOneStoryReader/);
    expect(route).toMatch(/isTrustedReaderAuthRequest/);
    expect(route).toMatch(/Cache-Control.+no-store/);
    expect(route).not.toMatch(/readerId:\s*parsed/);
    expect(route).not.toMatch(/body\.readerId/);
  });

  it("service never imports Auth.js admin helpers for journal access", () => {
    const service = readFileSync(path.join(__dirname, "service.ts"), "utf8");
    expect(service).not.toMatch(/from ["']@\/auth["']/);
    expect(service).not.toMatch(/requireAdminSession|isAdminRole/);
  });

  it("media access still ignores reader journal sessions for drafts", () => {
    const media = readFileSync(path.join(__dirname, "../media-access.ts"), "utf8");
    expect(media).toMatch(/from ["']@\/auth["']/);
    expect(media).not.toMatch(/journal|OneStoryReaderSession|os_reader_session/);
  });
});
