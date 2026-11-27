import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { OneStoryShareControls } from "./one-story-share-controls";

describe("OneStoryShareControls unpublished", () => {
  it("does not advertise owner-testing or any share URL when sharing is disabled", () => {
    const html = renderToStaticMarkup(
      createElement(OneStoryShareControls, {
        path: "/owner-testing/day/002",
        title: "Day 002",
        pdfUrl: null,
        allowShare: false,
      }),
    );
    expect(html).not.toContain("owner-testing");
    expect(html).not.toContain("Public share link");
    expect(html).not.toContain("/day/002");
  });

  it("renders copy/share for published paths when allowed", () => {
    const html = renderToStaticMarkup(
      createElement(OneStoryShareControls, {
        path: "/day/001",
        title: "Day 001",
        pdfUrl: null,
        allowShare: true,
      }),
    );
    expect(html).toContain("Copy permanent link");
    expect(html).toContain("Share");
  });
});
