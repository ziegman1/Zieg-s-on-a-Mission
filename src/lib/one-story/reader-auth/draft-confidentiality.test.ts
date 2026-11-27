import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("draft devotion confidentiality vs reader auth", () => {
  it("media access gates drafts on Auth.js ADMIN/STAFF only — not reader cookies", () => {
    const media = readFileSync(
      path.join(__dirname, "../media-access.ts"),
      "utf8",
    );
    expect(media).toMatch(/from ["']@\/auth["']/);
    expect(media).toMatch(/ADMIN|STAFF/);
    expect(media).not.toMatch(/os_reader_session|OneStoryReader|readOneStoryReaderSession/);
  });

  it("reader authorize path does not open draft media helpers", () => {
    const authorize = readFileSync(path.join(__dirname, "authorize.ts"), "utf8");
    expect(authorize).not.toMatch(/canAccessOneStoryMedia|media-access/);
  });
});
