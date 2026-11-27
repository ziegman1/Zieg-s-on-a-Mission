import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, it } from "vitest";

describe("ONE STORY admin wiring", () => {
  it("adds ONE STORY to admin nav", () => {
    const layout = readFileSync(resolve(process.cwd(), "src/app/admin/layout.tsx"), "utf8");
    expect(layout).toContain('href: "/admin/one-story"');
  });

  it("documents future subscription constraints without implementing them", () => {
    const dashboard = readFileSync(
      resolve(process.cwd(), "src/app/admin/one-story/page.tsx"),
      "utf8",
    );
    expect(dashboard).toContain("Reader accounts arrive in a later phase");
    expect(dashboard).not.toContain("subscriber count");
  });

  it("exposes draft publication preview entry points", () => {
    const dashboard = readFileSync(
      resolve(process.cwd(), "src/app/admin/one-story/page.tsx"),
      "utf8",
    );
    expect(dashboard).toContain('href="/admin/one-story/preview"');
    expect(
      readFileSync(
        resolve(process.cwd(), "src/app/admin/one-story/preview/page.tsx"),
        "utf8",
      ),
    ).toContain("requireAdminSession");
    expect(
      readFileSync(
        resolve(process.cwd(), "src/app/admin/one-story/preview/day/[dayNumber]/page.tsx"),
        "utf8",
      ),
    ).toContain('robots: { index: false');
    expect(
      readFileSync(
        resolve(process.cwd(), "src/app/admin/one-story/preview/journey/page.tsx"),
        "utf8",
      ),
    ).toContain("MY JOURNEY");
    expect(
      readFileSync(
        resolve(process.cwd(), "src/components/one-story/one-story-devotion-view.tsx"),
        "utf8",
      ),
    ).toContain("OneStoryMyResponsePrototype");
  });
});


