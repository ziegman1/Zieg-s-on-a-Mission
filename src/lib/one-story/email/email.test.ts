import { describe, expect, it } from "vitest";
import {
  buildDevotionEmailSubject,
  renderDevotionEmail,
  type DevotionEmailContent,
} from "@/lib/one-story/email/devotion-email";
import { buildPreviewText } from "@/lib/one-story/email/escape";
import { formatPartHeading, toRomanNumeral } from "@/lib/one-story/email/brand";
import { renderTransactionalEmail } from "@/lib/one-story/email/transactional";
import {
  buildOneStoryWelcomeEngageSection,
  renderOneStoryWelcomeEmail,
} from "@/lib/one-story/email/welcome-email";
import { OS_EMAIL_LAYOUT } from "@/lib/one-story/email/brand";
import { ONE_STORY_ENGAGE_GUIDE } from "@/lib/one-story/engaging-with-the-story";

function sample(overrides: Partial<DevotionEmailContent> = {}): DevotionEmailContent {
  return {
    firstName: "Ada",
    partNumber: 1,
    partTitle: "WHERE ARE YOU?",
    dayNumber: 1,
    title: "Before the Beginning",
    lyrics: "No measure.\nNo morning.\n\nNo mouth to name the dark.",
    thought: "Where do you find yourself before the story opens?",
    scripture: [
      {
        reference: "Psalm 90:2",
        text: "“Before the mountains were brought forth…”",
        translation: "BSB",
        order: 1,
      },
      {
        reference: "John 17:24",
        text: "You loved me before the foundation of the world.",
        order: 2,
      },
    ],
    reflection: "First paragraph of reflection.\n\nSecond paragraph stays together.",
    response: "Sit with the silence before the first word.",
    prayer: "Lord, meet me at the beginning.\n\nAmen.",
    devotionUrl: "https://onestoryjourney.com/day/001",
    myResponseUrl: "https://onestoryjourney.com/day/001#my-response",
    manageUrl: "https://onestoryjourney.com/subscribe/manage?token=preview-nonfunctional",
    unsubscribeUrl: "https://onestoryjourney.com/unsubscribe?token=preview-nonfunctional",
    siteUrl: "https://onestoryjourney.com",
    privacyUrl: "https://onestoryjourney.com/privacy",
    multimedia: {
      listenUrl: "https://onestoryjourney.com/api/one-story/media/audio/part-1",
      watchUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      pdfUrl: null,
    },
    ...overrides,
  };
}

describe("ONE STORY editorial devotion email", () => {
  it("builds zero-padded subject from day and title", () => {
    expect(buildDevotionEmailSubject(1, "Before the Beginning")).toBe(
      "Day 001 | Before the Beginning",
    );
    expect(buildDevotionEmailSubject(42, "Clay")).toBe("Day 042 | Clay");
  });

  it("uses original thought as preview text with safe length handling", () => {
    const long = "A".repeat(200);
    expect(buildPreviewText("  Quiet   thought\nline  ")).toBe("Quiet thought line");
    expect(buildPreviewText(long).endsWith("…")).toBe(true);
    expect(buildPreviewText(long).length).toBeLessThanOrEqual(141);
  });

  it("formats PART I roman headings dynamically", () => {
    expect(toRomanNumeral(1)).toBe("I");
    expect(toRomanNumeral(4)).toBe("IV");
    expect(formatPartHeading(1)).toBe("PART I");
    expect(formatPartHeading(12)).toBe("PART XII");
  });

  it("renders complete sections, scripture, unicode, and lyric breaks", () => {
    const rendered = renderDevotionEmail(sample());
    expect(rendered.subject).toBe("Day 001 | Before the Beginning");
    expect(rendered.previewText).toContain("before the story opens");
    expect(rendered.html).toContain("ONE STORY");
    expect(rendered.html).toContain("A JOURNEY THROUGH SCRIPTURE");
    expect(rendered.html).toContain("PART I");
    expect(rendered.html).toContain("WHERE ARE YOU?");
    expect(rendered.html).toContain("DAY 001");
    expect(rendered.html).toContain("Before the Beginning");
    expect(rendered.html).toContain("THE LYRICS");
    expect(rendered.html).toContain("THE THOUGHT");
    expect(rendered.html).toContain("THE SCRIPTURE");
    expect(rendered.html).toContain("THE REFLECTION");
    expect(rendered.html).toContain("THE RESPONSE");
    expect(rendered.html).toContain("MY RESPONSE");
    expect(rendered.html).toContain("Write My Response");
    expect(rendered.html).toContain("A space to reflect, wrestle, remember, and respond.");
    expect(rendered.html).toContain("THE PRAYER");
    expect(rendered.html).toContain("Psalm 90:2");
    expect(rendered.html).toContain("(BSB)");
    expect(rendered.html).toContain("“Before the mountains");
    expect(rendered.html).toContain("No measure.<br/>No morning.");
    expect(rendered.html).toContain('class="os-email-lyrics"');
    expect(rendered.html).toContain("font-style:italic");
    expect(rendered.html).toContain('class="os-email-thought"');
    expect(rendered.html).toContain("font-weight:700");
    expect(rendered.html).not.toMatch(/>Ada,</);
    expect(rendered.html).toContain("First paragraph of reflection.");
    expect(rendered.html).toContain("Second paragraph stays together.");
    expect(rendered.html).toContain('href="https://onestoryjourney.com/day/001#my-response"');
    expect(rendered.html).toContain("Listen to the song");
    expect(rendered.html).toContain("Watch the music video");
    expect(rendered.html).not.toContain("Download the PDF");
    expect(rendered.html).toContain("Manage Subscription");
    expect(rendered.html).toContain("Unsubscribe");
    expect(rendered.html).toContain("You are receiving this email because you subscribed to ONE STORY");
    expect(rendered.html).toContain("Berean Standard Bible");
    expect(rendered.html).toContain("berean.bible");
    expect(rendered.html).toContain("/privacy");
    expect(rendered.html).not.toContain("private journal entry");
    expect(rendered.html).not.toContain("<script");
  });

  it("escapes HTML in devotion fields", () => {
    const rendered = renderDevotionEmail(
      sample({
        title: `Day <b>One</b>`,
        thought: `Thought with <script>alert(1)</script>`,
        lyrics: `Line & <em>emphasis</em>`,
        reflection: `Note with <img src=x onerror=alert(1)>`,
      }),
    );
    expect(rendered.html).not.toContain("<script>alert(1)</script>");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).toContain("&lt;img src=x");
    expect(rendered.html).toContain("Day &lt;b&gt;One&lt;/b&gt;");
    expect(rendered.html).toContain("Line &amp; &lt;em&gt;emphasis&lt;/em&gt;");
  });

  it("omits missing multimedia links", () => {
    const rendered = renderDevotionEmail(sample({ multimedia: {} }));
    expect(rendered.html).not.toContain("Listen to the song");
    expect(rendered.html).not.toContain("Watch the music video");
    expect(rendered.html).not.toContain("Download the PDF");
  });

  it("produces complete plain-text alternative", () => {
    const rendered = renderDevotionEmail(sample());
    expect(rendered.text).toContain("ONE STORY");
    expect(rendered.text).toContain("PART I");
    expect(rendered.text).toContain("DAY 001");
    expect(rendered.text).toContain("THE LYRICS");
    expect(rendered.text).toContain("No measure.\nNo morning.");
    expect(rendered.text).toContain("THE THOUGHT");
    expect(rendered.text).toContain("THE SCRIPTURE");
    expect(rendered.text).toContain("Psalm 90:2 (BSB)");
    expect(rendered.text).toContain("MY RESPONSE");
    expect(rendered.text).toContain("Write My Response:");
    expect(rendered.text).toContain("https://onestoryjourney.com/day/001#my-response");
    expect(rendered.text).toContain("Manage Subscription:");
    expect(rendered.text).toContain("Unsubscribe:");
    expect(rendered.text).toContain("Listen to the song:");
  });

  it("handles long titles and thoughts without clipping content", () => {
    const longThought = "Thought sentence. ".repeat(40).trim();
    const rendered = renderDevotionEmail(
      sample({
        title: "A Very Long Devotional Title That Still Must Appear Fully In The Header",
        thought: longThought,
      }),
    );
    expect(rendered.html).toContain(
      "A Very Long Devotional Title That Still Must Appear Fully In The Header",
    );
    expect(rendered.html).toContain(longThought.slice(0, 40));
    expect(rendered.text).toContain(longThought);
  });

  it("stays well under Gmail clipping for a long devotion body", () => {
    const longReflection = ("Paragraph of reflection content. ".repeat(80) + "\n\n").repeat(6);
    const rendered = renderDevotionEmail(sample({ reflection: longReflection }));
    expect(rendered.estimatedHtmlBytes).toBeLessThan(OS_EMAIL_LAYOUT.gmailClipWarnBytes);
    expect(rendered.html).toContain("Paragraph of reflection content.");
  });

  it("uses responsive column max-width and parchment/eternity palette", () => {
    const rendered = renderDevotionEmail(sample());
    expect(rendered.html).toContain(`max-width:${OS_EMAIL_LAYOUT.maxWidthPx}px`);
    expect(rendered.html).toContain("#141B22");
    expect(rendered.html).toContain("#F4F0E8");
    expect(rendered.html).toContain("#B69A60");
    expect(rendered.html).toContain("lang=\"en\"");
  });
});

describe("ONE STORY transactional email identity", () => {
  it("keeps security notices free of subscription promotion", () => {
    const rendered = renderTransactionalEmail({
      kind: "security_notice",
      siteUrl: "https://onestoryjourney.com",
      firstName: "Ada",
      detail: "A new sign-in was requested for your reader account.",
    });
    expect(rendered.subject).toContain("security");
    expect(rendered.html).toContain("Security notice");
    expect(rendered.html).not.toContain("Confirm subscription");
    expect(rendered.html).not.toContain("Day 001");
    expect(rendered.html).not.toContain("THE LYRICS");
    expect(rendered.text).toContain("does not promote subscriptions");
  });

  it("renders subscription confirmation with shared chrome", () => {
    const rendered = renderTransactionalEmail({
      kind: "subscription_confirm",
      siteUrl: "https://onestoryjourney.com",
      firstName: "Ada",
      actionUrl: "https://onestoryjourney.com/subscribe/confirm?token=x",
      expiresLabel: "24 hours",
    });
    expect(rendered.subject).toContain("Confirm");
    expect(rendered.html).toContain("Begin your journey.");
    expect(rendered.html).toContain("Confirm My Subscription");
    expect(rendered.html).toContain("Ada, you're one step away");
    expect(rendered.html).toContain("beginning with Day 001");
    expect(rendered.html).toContain("expires in 24 hours");
    expect(rendered.html).toContain("#141B22");
    expect(rendered.html).toContain("#F4F0E8");
    expect(rendered.text).toContain("Day 001");
  });

  it("prepares welcome engage section from the shared editorial source", () => {
    const section = buildOneStoryWelcomeEngageSection(
      "https://onestoryjourney.com/engaging-with-the-story",
    );
    expect(section.headingBefore).toBe(
      ONE_STORY_ENGAGE_GUIDE.welcomeEmail.beforeYouBeginHeading,
    );
    expect(section.bodyBefore).toBe(
      ONE_STORY_ENGAGE_GUIDE.welcomeEmail.beforeYouBeginBody,
    );
    expect(section.html).toContain("#763B35");
    expect(section.html).not.toContain(
      `>${ONE_STORY_ENGAGE_GUIDE.welcomeEmail.linkLabel}</a>`,
    );
    expect(section.text).toContain(
      "https://onestoryjourney.com/engaging-with-the-story",
    );
  });

  it("renders the full welcome email from Engaging with the Story", () => {
    const rendered = renderOneStoryWelcomeEmail({
      firstName: "Ada",
      siteUrl: "https://onestoryjourney.com",
      guideUrl: "https://onestoryjourney.com/engaging-with-the-story",
      dayOneUrl: "https://onestoryjourney.com/day/001",
      manageUrl: "https://onestoryjourney.com/subscribe/manage?token=x",
      unsubscribeUrl: "https://onestoryjourney.com/unsubscribe?token=x",
    });
    expect(rendered.subject).toBe("Welcome to ONE STORY");
    expect(rendered.html).toContain("Before our story began, His already was.");
    expect(rendered.html).toContain("Welcome to ONE STORY.");
    expect(rendered.html).toContain("Before you begin");
    expect(rendered.html).toContain("Engaging with the Story");
    expect(rendered.html).toContain("entirely optional");
    expect(rendered.html).toContain("https://onestoryjourney.com/day/001");
    expect(rendered.html).toContain("Manage Subscription");
    expect(rendered.html).toContain("Welcome to the journey.");
    expect(rendered.html).toContain("os-email-secondary-nav");
    expect(rendered.html).not.toContain(
      "This welcome is separate from daily devotion emails",
    );
    // Tagline retained in footer, not repeated in body after Before you begin.
    expect(rendered.html).toContain("One story. One day at a time.");
    expect(rendered.text).toContain("Before our story began");
    expect(rendered.estimatedHtmlBytes).toBeGreaterThan(1000);
    expect(rendered.estimatedHtmlBytes).toBeLessThan(50_000);
  });
});
