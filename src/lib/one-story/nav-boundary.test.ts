import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walkTsx(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkTsx(full, out);
    else if (name.endsWith(".tsx") || name.endsWith(".ts")) out.push(full);
  }
  return out;
}

describe("ONE STORY server→client navigation boundary", () => {
  it("does not pass dayHref/partHref function props from app pages", () => {
    const roots = [
      join(process.cwd(), "src/app/admin/one-story"),
      join(process.cwd(), "src/app/(one-story-publication)"),
    ];
    const offenders: string[] = [];
    for (const root of roots) {
      for (const file of walkTsx(root)) {
        const src = readFileSync(file, "utf8");
        if (/dayHref=\{/.test(src) || /partHref=\{/.test(src)) {
          offenders.push(file.replace(process.cwd() + "/", ""));
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("client Mark Complete and Journal History accept serializable dayBase", () => {
    const mark = readFileSync(
      join(process.cwd(), "src/components/one-story/one-story-mark-complete.tsx"),
      "utf8",
    );
    const journal = readFileSync(
      join(process.cwd(), "src/components/one-story/one-story-journal-history.tsx"),
      "utf8",
    );
    expect(mark).toContain("dayBase: string");
    expect(mark).not.toContain("dayHref:");
    expect(journal).toContain("dayBase: string");
    expect(journal).not.toContain("dayHref:");
  });

  it("part view CTA uses Begin the Journey", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/one-story/one-story-part-view.tsx"),
      "utf8",
    );
    expect(src).toContain("Begin the Journey");
    expect(src).not.toContain("Begin Part");
  });
});
