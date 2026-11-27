import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ONE_STORY_AGE_ELIGIBILITY_VERSION,
  ONE_STORY_AGE_ELIGIBILITY_WORDING,
  ONE_STORY_JOURNAL_CONSENT_VERSION,
  ONE_STORY_JOURNAL_CONSENT_WORDING,
  ONE_STORY_PRIVACY_REQUEST_SUBJECT,
  ONE_STORY_SUPPORT_EMAIL,
} from "@/lib/one-story/privacy/consent-copy";
import { readerHasAgeEligibility } from "@/lib/one-story/privacy/age-eligibility";
import { readerHasActiveJournalConsent } from "@/lib/one-story/privacy/journal-consent";
import { ONE_STORY_CONSENT_WORDING } from "@/lib/one-story/subscriptions/consent-copy";

const root = join(process.cwd());

describe("ONE STORY privacy consent copy", () => {
  it("uses approved age and journal wording", () => {
    expect(ONE_STORY_AGE_ELIGIBILITY_WORDING).toBe(
      "I confirm that I am 18 years of age or older.",
    );
    expect(ONE_STORY_AGE_ELIGIBILITY_VERSION).toBe("age-18-v1");
    expect(ONE_STORY_JOURNAL_CONSENT_WORDING).toContain(
      "I explicitly consent to ONE STORY processing and storing",
    );
    expect(ONE_STORY_JOURNAL_CONSENT_VERSION).toBe("journal-v1");
    expect(ONE_STORY_SUPPORT_EMAIL).toBe("support@onestoryjourney.com");
    expect(ONE_STORY_PRIVACY_REQUEST_SUBJECT).toBe("Privacy Request");
    expect(ONE_STORY_CONSENT_WORDING).toBe(
      "I would like to receive the daily ONE STORY devotional by email.",
    );
  });

  it("does not treat missing eligibility or consent as granted", () => {
    expect(readerHasAgeEligibility({ ageConfirmedAt: null })).toBe(false);
    expect(
      readerHasActiveJournalConsent({
        journalConsentAt: null,
        journalConsentWithdrawnAt: null,
      }),
    ).toBe(false);
    expect(
      readerHasActiveJournalConsent({
        journalConsentAt: new Date(),
        journalConsentWithdrawnAt: new Date(),
      }),
    ).toBe(false);
  });

  it("keeps publication layout free of storefront analytics providers", () => {
    const layout = readFileSync(
      join(root, "src/app/(one-story-publication)/layout.tsx"),
      "utf8",
    );
    expect(layout).not.toContain("AnalyticsPrivacyProvider");
    expect(layout).not.toContain("AnalyticsConsentBanner");
    expect(layout).not.toContain("@vercel/analytics");
    expect(layout).not.toContain("SpeedInsights");
  });

  it("publishes privacy contact and adult eligibility in the public policy", () => {
    const policy = readFileSync(
      join(root, "src/app/(one-story-publication)/one-story/privacy/page.tsx"),
      "utf8",
    );
    expect(policy).toContain("ONE_STORY_SUPPORT_EMAIL");
    expect(policy).toContain("ONE_STORY_PRIVACY_REQUEST_SUBJECT");
    expect(policy).toContain("ONE_STORY_AGE_ELIGIBILITY_WORDING");
    expect(policy).not.toContain("privacy@onestoryjourney.com");
    expect(policy).not.toContain("hello@onestoryjourney.com");
    expect(policy).toContain("server-side encryption");
    expect(policy).toContain("not end-to-end");
    expect(policy).not.toContain("feature flag");
    expect(policy).toContain("November 27, 2026");
  });
});
