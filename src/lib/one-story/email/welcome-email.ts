/**
 * Reusable welcome-email copy for ONE STORY subscription onboarding.
 * Content is prepared for a future welcome template — not wired to delivery.
 */

import {
  OS_EMAIL_COLORS as C,
  OS_EMAIL_FONTS as F,
} from "@/lib/one-story/email/brand";
import { escapeHtml } from "@/lib/one-story/email/escape";
import { ONE_STORY_ENGAGE_GUIDE } from "@/lib/one-story/engaging-with-the-story";
import { absoluteOneStoryCanonicalEngagingUrl } from "@/lib/one-story/site";

export type OneStoryWelcomeEngageSection = {
  guideUrl: string;
  headingBefore: string;
  bodyBefore: string;
  linkLabel: string;
  html: string;
  text: string;
};

/**
 * Canonical "Before you begin" + Engaging with the Story block for a future
 * welcome email. Does not send mail.
 */
export function buildOneStoryWelcomeEngageSection(
  guideUrl: string = absoluteOneStoryCanonicalEngagingUrl(),
): OneStoryWelcomeEngageSection {
  const { welcomeEmail } = ONE_STORY_ENGAGE_GUIDE;
  const paragraphs = welcomeEmail.beforeYouBeginBody.split("\n\n");
  const bodyHtml = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 1em;font-family:${F.body};font-size:16px;line-height:1.65;color:${C.bodyInk};">${escapeHtml(p)}</p>`,
    )
    .join("");

  const html = `
<tr><td style="padding:28px 36px 0;">
  <p style="margin:0 0 12px;font-family:${F.sans};font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:${C.ancientGold};">${escapeHtml(welcomeEmail.beforeYouBeginHeading)}</p>
  ${bodyHtml}
  <p style="margin:1.25em 0 0;font-family:${F.sans};font-size:14px;">
    <a href="${escapeHtml(guideUrl)}" style="color:${C.earth};text-decoration:underline;" rel="noreferrer">${escapeHtml(welcomeEmail.linkLabel)}</a>
  </p>
</td></tr>`.trim();

  const text = [
    welcomeEmail.beforeYouBeginHeading,
    "",
    welcomeEmail.beforeYouBeginBody,
    "",
    `${welcomeEmail.linkLabel}: ${guideUrl}`,
  ].join("\n");

  return {
    guideUrl,
    headingBefore: welcomeEmail.beforeYouBeginHeading,
    bodyBefore: welcomeEmail.beforeYouBeginBody,
    linkLabel: welcomeEmail.linkLabel,
    html,
    text,
  };
}
