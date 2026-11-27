import { describe, expect, it } from "vitest";
import {
  ONE_STORY_ENGAGE_GUIDE,
  ONE_STORY_ENGAGE_PATH_SEGMENT,
} from "./engaging-with-the-story";
import { buildOneStoryWelcomeEngageSection } from "./email/welcome-email";
import {
  absoluteOneStoryCanonicalEngagingUrl,
  isAllowedOneStoryStandalonePath,
  mapStandalonePathToInternal,
  oneStoryEngagingHref,
} from "./site";
import {
  ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES,
  oneStoryNavRoutesForSurface,
} from "./nav-routes";

describe("Engaging with the Story editorial source", () => {
  it("preserves the seven elements in order with exact purpose lines", () => {
    expect(ONE_STORY_ENGAGE_GUIDE.elements.map((e) => e.name)).toEqual([
      "THE LYRICS",
      "THE THOUGHT",
      "THE SCRIPTURE",
      "THE REFLECTION",
      "THE RESPONSE",
      "MY RESPONSE",
      "THE PRAYER",
    ]);
    expect(ONE_STORY_ENGAGE_GUIDE.elements.map((e) => e.purpose)).toEqual([
      "Enter the story.",
      "Wrestle with the truth.",
      "Discover the foundation.",
      "Explore the implications.",
      "Move from understanding to obedience.",
      "Make the journey personal.",
      "Respond to the One revealed.",
    ]);
    expect(ONE_STORY_ENGAGE_GUIDE.title).toBe("Engaging with the Story");
    expect(ONE_STORY_ENGAGE_GUIDE.tagline).toBe(
      "More than something to read. Something to enter into.",
    );
    expect(ONE_STORY_ENGAGE_GUIDE.closingStatement).toBe(
      "The purpose is not simply to make your way through the story, but to allow the truth of the story to shape the way you live.",
    );
    expect(ONE_STORY_ENGAGE_GUIDE.closingTagline).toBe(
      "One story. One day at a time.",
    );
    expect(ONE_STORY_ENGAGE_GUIDE.disclosure.summaryLabel).toBe(
      "How to engage with this devotion",
    );
    expect(ONE_STORY_ENGAGE_GUIDE.homepage.linkLabel).toBe(
      "Discover how to engage with each devotion",
    );
  });

  it("keeps path segment and surface hrefs aligned", () => {
    expect(ONE_STORY_ENGAGE_PATH_SEGMENT).toBe("engaging-with-the-story");
    expect(oneStoryEngagingHref("zoam")).toBe("/one-story/engaging-with-the-story");
    expect(oneStoryEngagingHref("standalone")).toBe("/engaging-with-the-story");
    expect(oneStoryNavRoutesForSurface("standalone").engaging).toBe(
      "/engaging-with-the-story",
    );
    expect(ONE_STORY_ADMIN_PREVIEW_NAV_ROUTES.engaging).toBe(
      "/admin/one-story/preview/engaging-with-the-story",
    );
    expect(mapStandalonePathToInternal("/engaging-with-the-story")).toBe(
      "/one-story/engaging-with-the-story",
    );
    expect(isAllowedOneStoryStandalonePath("/engaging-with-the-story")).toBe(true);
    expect(
      isAllowedOneStoryStandalonePath("/one-story/engaging-with-the-story"),
    ).toBe(true);
  });

  it("builds welcome-email engage section without sending", () => {
    const section = buildOneStoryWelcomeEngageSection(
      "https://onestoryjourney.com/engaging-with-the-story",
    );
    expect(section.headingBefore).toBe("Before you begin");
    expect(section.linkLabel).toBe("Engaging with the Story");
    expect(section.html).toContain("Before you begin");
    expect(section.html).toContain("#763B35");
    expect(section.text).toContain("entirely optional");
    expect(section.text).toContain("Your journey begins at the beginning.");
    expect(section.text).toContain(
      "https://onestoryjourney.com/engaging-with-the-story",
    );
    expect(absoluteOneStoryCanonicalEngagingUrl()).toMatch(
      /engaging-with-the-story$/,
    );
  });
});
