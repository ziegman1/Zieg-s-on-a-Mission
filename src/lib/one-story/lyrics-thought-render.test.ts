import { describe, expect, it } from "vitest";
import { renderOneStoryMarkdownToHtml } from "./sanitize";

describe("lyrics and thought HTML line breaks", () => {
  it("renders single-newline lyric lines with br (not separate paragraphs)", () => {
    const html = renderOneStoryMarkdownToHtml(
      "No measure.\nNo morning.\nNo mouth to name the dark.",
    );
    expect(html).toBe(
      "<p>No measure.<br />\nNo morning.<br />\nNo mouth to name the dark.</p>",
    );
    // CSS must not use white-space:pre-line on lyrics, or the newline after <br /> doubles gaps.
  });

  it("preserves stanza breaks as separate paragraphs", () => {
    const html = renderOneStoryMarkdownToHtml("Line A\nLine B\n\nLine C");
    expect(html).toContain("<p>Line A<br />\nLine B</p>");
    expect(html).toContain("<p>Line C</p>");
  });

  it("renders thought line breaks without inventing extra paragraphs", () => {
    const html = renderOneStoryMarkdownToHtml(
      "Everything exists.\nNot because something was missing,\nbut because nothing was.",
    );
    expect(html.match(/<p>/g)?.length).toBe(1);
    expect(html).toContain("<br />");
  });
});
