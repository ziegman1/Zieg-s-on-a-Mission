/**
 * Welcome email for ONE STORY subscription onboarding.
 * Owner-approved editorial copy lives in ONE_STORY_ENGAGE_GUIDE.welcomeEmail.
 * Links to Engaging with the Story without duplicating the full guide.
 *
 * Separate from Day 001 devotion delivery. Does not advance the devotion cursor.
 * Real sending stays gated by mock / outbound guards / feature flags.
 */

import {
  OS_EMAIL_COLORS as C,
  OS_EMAIL_CONFIRMED_SUBSCRIBER_REASON,
  OS_EMAIL_FONTS as F,
  OS_EMAIL_LAYOUT,
} from "@/lib/one-story/email/brand";
import { escapeHtml } from "@/lib/one-story/email/escape";
import { wrapOneStoryEmailShell } from "@/lib/one-story/email/shell";
import { ONE_STORY_ENGAGE_GUIDE } from "@/lib/one-story/engaging-with-the-story";
import {
  absoluteOneStoryCanonicalDayUrl,
  absoluteOneStoryCanonicalEngagingUrl,
  absoluteOneStoryCanonicalHomeUrl,
  getConfiguredOneStoryPublicOrigin,
} from "@/lib/one-story/site";

export type OneStoryWelcomeEngageSection = {
  guideUrl: string;
  headingBefore: string;
  bodyBefore: string;
  linkLabel: string;
  html: string;
  text: string;
};

export type OneStoryWelcomeEmailInput = {
  firstName?: string | null;
  guideUrl?: string;
  dayOneUrl?: string;
  signInUrl?: string;
  siteUrl?: string;
  privacyUrl?: string;
  manageUrl?: string | null;
  unsubscribeUrl?: string | null;
  mailingAddress?: string | null;
};

export type RenderedWelcomeEmail = {
  subject: string;
  previewText: string;
  html: string;
  text: string;
  estimatedHtmlBytes: number;
};

function paragraphsHtml(paragraphs: readonly string[]): string {
  return paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 1em;font-family:${F.body};font-size:16px;line-height:1.65;color:${C.bodyInk};">${escapeHtml(p)}</p>`,
    )
    .join("");
}

/**
 * "Before you begin" block — links into Engaging via the gold CTA only.
 */
export function buildOneStoryWelcomeEngageSection(
  guideUrl: string = absoluteOneStoryCanonicalEngagingUrl(),
): OneStoryWelcomeEngageSection {
  const { welcomeEmail } = ONE_STORY_ENGAGE_GUIDE;
  const html = `
<tr><td style="padding:28px 36px 0;" class="os-email-pad">
  <p style="margin:0 0 12px;font-family:${F.sans};font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:${C.earth};">${escapeHtml(welcomeEmail.beforeYouBeginHeading)}</p>
  ${paragraphsHtml([welcomeEmail.beforeYouBeginBody])}
  <p style="margin:0 0 1em;font-family:${F.body};font-size:16px;line-height:1.65;color:${C.bodyInk};">${escapeHtml(welcomeEmail.accountInvite)}</p>
  <p style="margin:0;font-family:${F.body};font-size:16px;line-height:1.65;color:${C.bodyInk};">${escapeHtml(welcomeEmail.paceNote)}</p>
</td></tr>`.trim();

  const text = [
    welcomeEmail.beforeYouBeginHeading,
    "",
    welcomeEmail.beforeYouBeginBody,
    "",
    welcomeEmail.accountInvite,
    "",
    welcomeEmail.paceNote,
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

/**
 * Full owner-approved welcome email. Does not send mail.
 * Chrome wordmark is omitted — brand appears once in the hero header.
 */
export function renderOneStoryWelcomeEmail(
  input: OneStoryWelcomeEmailInput = {},
): RenderedWelcomeEmail {
  const copy = ONE_STORY_ENGAGE_GUIDE.welcomeEmail;
  const siteUrl = (
    input.siteUrl ??
    getConfiguredOneStoryPublicOrigin() ??
    absoluteOneStoryCanonicalHomeUrl()
  ).replace(/\/$/, "");
  const guideUrl = input.guideUrl ?? absoluteOneStoryCanonicalEngagingUrl();
  const dayOneUrl = input.dayOneUrl ?? absoluteOneStoryCanonicalDayUrl(1);
  const signInUrl = input.signInUrl ?? `${siteUrl}/sign-in`;
  const privacyUrl = input.privacyUrl ?? `${siteUrl}/privacy`;
  const engage = buildOneStoryWelcomeEngageSection(guideUrl);

  const subject = "Welcome to ONE STORY";
  const previewText = copy.heroLine;

  // Single brand presentation (no duplicate chrome wordmark).
  const titleRow = `<tr><td align="center" style="background-color:${C.eternity};padding:28px 36px 8px;">
    <p style="margin:0;font-family:${F.display};font-size:13px;letter-spacing:0.28em;color:${C.ancientGold};text-transform:uppercase;">${escapeHtml(copy.brandLine)}</p>
  </td></tr>
  <tr><td align="center" style="background-color:${C.eternity};padding:4px 36px 8px;">
    <p style="margin:0;font-family:${F.title};font-size:15px;font-style:italic;color:${C.parchmentSoft};">${escapeHtml(copy.kicker)}</p>
  </td></tr>
  <tr><td align="center" style="background-color:${C.eternity};padding:12px 36px 28px;">
    <p style="margin:0;font-family:${F.title};font-size:22px;line-height:1.4;color:${C.parchment};">${escapeHtml(copy.heroLine)}</p>
  </td></tr>`;

  const openingRow = `<tr><td style="padding:28px 36px 0;" class="os-email-pad">
    <p style="margin:0 0 1em;font-family:${F.title};font-size:20px;line-height:1.4;color:${C.thoughtInk};">${escapeHtml(copy.greeting)}</p>
    ${paragraphsHtml(copy.openingParagraphs)}
  </td></tr>`;

  const ctaRow = `<tr><td align="center" style="padding:24px 36px 8px;" class="os-email-pad">
    <a href="${escapeHtml(guideUrl)}" style="display:inline-block;background-color:${C.ancientGold};color:${C.eternity};text-decoration:none;padding:14px 22px;font-family:${F.sans};font-size:14px;letter-spacing:0.06em;" rel="noreferrer">${escapeHtml(copy.linkLabel)}</a>
  </td></tr>
  <tr><td align="center" style="padding:10px 36px 0;" class="os-email-pad">
    <p class="os-email-secondary-nav" style="margin:0;font-family:${F.sans};font-size:13px;line-height:1.7;">
      <a href="${escapeHtml(dayOneUrl)}" style="color:${C.earth};text-decoration:underline;" rel="noreferrer">Begin with Day 001</a>
      <span class="os-email-secondary-sep" style="color:${C.ash};">&nbsp;·&nbsp;</span>
      <a href="${escapeHtml(signInUrl)}" style="color:${C.earth};text-decoration:underline;" rel="noreferrer">Create a free account</a>
      <span class="os-email-secondary-sep" style="color:${C.ash};">&nbsp;·&nbsp;</span>
      <a href="${escapeHtml(siteUrl)}" style="color:${C.earth};text-decoration:underline;" rel="noreferrer">Visit ONE STORY</a>
    </p>
  </td></tr>
  <tr><td align="center" style="padding:24px 36px 28px;" class="os-email-pad">
    <p style="margin:0;font-family:${F.title};font-size:18px;font-style:italic;color:${C.thoughtInk};">${escapeHtml(copy.closing)}</p>
  </td></tr>`;

  const bodyHtml = `
    ${titleRow}
    <tr><td style="background-color:${C.parchment};padding:0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${openingRow}
        ${engage.html}
        ${ctaRow}
      </table>
    </td></tr>`;

  const useDevotionFooter = Boolean(input.manageUrl && input.unsubscribeUrl);
  const html = wrapOneStoryEmailShell({
    previewText,
    bodyHtml,
    omitChromeHeader: true,
    footer: useDevotionFooter
      ? {
          kind: "devotion",
          siteUrl,
          privacyUrl,
          manageUrl: input.manageUrl!,
          unsubscribeUrl: input.unsubscribeUrl!,
          mailingAddress: input.mailingAddress,
        }
      : {
          kind: "transactional",
          siteUrl,
          privacyUrl,
          reason: OS_EMAIL_CONFIRMED_SUBSCRIBER_REASON,
        },
  });

  const text = [
    copy.brandLine,
    copy.kicker,
    "",
    copy.heroLine,
    "",
    copy.greeting,
    "",
    ...copy.openingParagraphs.flatMap((p) => [p, ""]),
    engage.text,
    "",
    `Begin with Day 001: ${dayOneUrl}`,
    `Create a free account: ${signInUrl}`,
    `Visit ONE STORY: ${siteUrl}`,
    "",
    copy.closing,
    "",
    OS_EMAIL_CONFIRMED_SUBSCRIBER_REASON,
    input.manageUrl ? `Manage subscription: ${input.manageUrl}` : "",
    input.unsubscribeUrl ? `Unsubscribe: ${input.unsubscribeUrl}` : "",
    `Privacy: ${privacyUrl}`,
  ]
    .filter((line) => line !== undefined)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");

  const estimatedHtmlBytes = Buffer.byteLength(html, "utf8");

  return {
    subject,
    previewText,
    html,
    text,
    estimatedHtmlBytes,
  };
}

export function previewOneStoryWelcomeEmail(
  input: OneStoryWelcomeEmailInput = {},
): RenderedWelcomeEmail {
  return renderOneStoryWelcomeEmail(input);
}

export function welcomeEmailApproachesGmailClip(htmlBytes: number): boolean {
  return htmlBytes >= OS_EMAIL_LAYOUT.gmailClipWarnBytes * 0.75;
}
