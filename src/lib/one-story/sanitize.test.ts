import { describe, expect, it } from "vitest";
import {
  renderOneStoryMarkdownToHtml,
  sanitizeOneStoryPlainField,
  stripHtmlTags,
} from "./sanitize";

describe("one-story sanitize", () => {
  it("strips raw HTML", () => {
    expect(stripHtmlTags('<script>alert(1)</script>Hello')).toBe("alert(1)Hello");
    expect(sanitizeOneStoryPlainField("<b>Bold</b> **ok**")).toContain("**ok**");
    expect(sanitizeOneStoryPlainField("<b>Bold</b> **ok**")).not.toContain("<b>");
  });

  it("renders safe markdown without executing HTML", () => {
    const html = renderOneStoryMarkdownToHtml('Hello **world**\n\n<script>x</script>');
    expect(html).toContain("<strong>world</strong>");
    expect(html).not.toContain("<script>");
    // Tags are stripped before escape; leftover text is not executable.
    expect(html).toContain("x");
    expect(renderOneStoryMarkdownToHtml("a <b>b</b> c")).toContain("a b c");
  });

  it("preserves paragraph breaks", () => {
    const html = renderOneStoryMarkdownToHtml("One\n\nTwo");
    expect(html.match(/<p>/g)?.length).toBe(2);
  });
});
