import { ONE_STORY_SECTION_LABELS } from "@/lib/one-story/section-labels";
import { formatDayNumber } from "@/lib/one-story/day-url";
import type { OneStoryScripturePassage } from "@/lib/one-story/types";
import {
  formatPartHeading,
  OS_EMAIL_COLORS as C,
  OS_EMAIL_FONTS as F,
  OS_EMAIL_KICKER,
  OS_EMAIL_LAYOUT,
} from "@/lib/one-story/email/brand";
import {
  buildPreviewText,
  escapeHtml,
  normalizeNewlines,
} from "@/lib/one-story/email/escape";
import {
  goldDividerRow,
  sectionLabelRow,
  wrapOneStoryEmailShell,
} from "@/lib/one-story/email/shell";

export type DevotionEmailMultimedia = {
  listenUrl?: string | null;
  watchUrl?: string | null;
  pdfUrl?: string | null;
};

export type DevotionEmailContent = {
  firstName: string | null;
  partNumber: number | null;
  partTitle: string | null;
  dayNumber: number;
  title: string;
  lyrics: string;
  thought: string;
  scripture: OneStoryScripturePassage[];
  reflection: string;
  response: string;
  prayer: string;
  devotionUrl: string;
  myResponseUrl: string;
  manageUrl: string;
  unsubscribeUrl: string;
  siteUrl?: string;
  privacyUrl?: string;
  /** Physical mailing address when configured — never invented in templates. */
  mailingAddress?: string | null;
  multimedia?: DevotionEmailMultimedia;
};

export type RenderedDevotionEmail = {
  subject: string;
  previewText: string;
  html: string;
  text: string;
  estimatedHtmlBytes: number;
  approachesGmailClip: boolean;
};

function paragraphsHtml(
  text: string,
  style: { color: string; fontSize: string; lineHeight: string; fontFamily: string; align?: string },
): string {
  const align = style.align ? `text-align:${style.align};` : "";
  return normalizeNewlines(text)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 1.15em;font-family:${style.fontFamily};font-size:${style.fontSize};line-height:${style.lineHeight};color:${style.color};${align}">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`,
    )
    .join("");
}

function lyricsHtml(text: string): string {
  return paragraphsHtml(text, {
    color: C.bodyInk,
    fontSize: "18px",
    lineHeight: "1.65",
    fontFamily: F.title,
    align: "center",
  });
}

function thoughtHtml(text: string): string {
  return paragraphsHtml(text, {
    color: C.thoughtInk,
    fontSize: "22px",
    lineHeight: "1.45",
    fontFamily: F.title,
    align: "center",
  }).replace(/font-size:22px/g, "font-size:22px").replace(
    /<p style="/g,
    `<p class="os-email-thought" style="`,
  );
}

function bodyParagraphsHtml(text: string): string {
  return paragraphsHtml(text, {
    color: C.bodyInk,
    fontSize: "17px",
    lineHeight: "1.75",
    fontFamily: F.body,
  }).replace(/<p style="/g, `<p class="os-email-body" style="`);
}

function prayerHtml(text: string): string {
  return paragraphsHtml(text, {
    color: C.graphite,
    fontSize: "16px",
    lineHeight: "1.7",
    fontFamily: F.body,
  });
}

function scriptureHtml(passages: OneStoryScripturePassage[]): string {
  if (!passages.length) {
    return `<p style="margin:0;font-family:${F.sans};font-size:14px;color:${C.ash};text-align:center;">—</p>`;
  }
  return passages
    .map((s) => {
      const translation = s.translation?.trim()
        ? ` <span style="font-family:${F.sans};font-size:12px;letter-spacing:0.04em;color:${C.ash};">(${escapeHtml(s.translation.trim())})</span>`
        : "";
      const body = escapeHtml(normalizeNewlines(s.text).trim()).replace(/\n/g, "<br/>");
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 1.25em;">
        <tr><td style="font-family:${F.sans};font-size:12px;letter-spacing:0.08em;color:${C.earth};text-transform:uppercase;">${escapeHtml(s.reference)}${translation}</td></tr>
        <tr><td style="padding-top:8px;font-family:${F.body};font-size:17px;line-height:1.7;color:${C.bodyInk};">${body}</td></tr>
      </table>`;
    })
    .join("");
}

function scripturePlain(passages: OneStoryScripturePassage[]): string {
  if (!passages.length) return "—";
  return passages
    .map(
      (s) =>
        `${s.reference}${s.translation ? ` (${s.translation})` : ""}\n${normalizeNewlines(s.text).trim()}`,
    )
    .join("\n\n");
}

function paragraphsPlain(text: string): string {
  return normalizeNewlines(text).trim();
}

function resolveSiteUrls(content: DevotionEmailContent): {
  siteUrl: string;
  privacyUrl: string;
} {
  const siteUrl =
    content.siteUrl?.trim() ||
    (() => {
      try {
        return new URL(content.devotionUrl).origin;
      } catch {
        return "https://onestoryjourney.com";
      }
    })();
  const privacyUrl = content.privacyUrl?.trim() || `${siteUrl.replace(/\/$/, "")}/privacy`;
  return { siteUrl, privacyUrl };
}

function multimediaLinksHtml(mm: DevotionEmailMultimedia | undefined): string {
  if (!mm) return "";
  const links: Array<{ href: string; label: string }> = [];
  if (mm.listenUrl?.trim()) links.push({ href: mm.listenUrl.trim(), label: "Listen to the song" });
  if (mm.watchUrl?.trim()) links.push({ href: mm.watchUrl.trim(), label: "Watch the music video" });
  if (mm.pdfUrl?.trim()) links.push({ href: mm.pdfUrl.trim(), label: "Download the PDF" });
  if (!links.length) return "";
  const items = links
    .map(
      (l) =>
        `<a href="${escapeHtml(l.href)}" style="color:${C.earth};text-decoration:underline;" rel="noreferrer">${escapeHtml(l.label)}</a>`,
    )
    .join(`<span style="color:${C.ash};">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`);
  return `
    <tr><td align="center" class="os-email-pad" style="padding:8px 36px 4px;font-family:${F.sans};font-size:13px;line-height:1.7;">
      ${items}
    </td></tr>`;
}

function multimediaLinksPlain(mm: DevotionEmailMultimedia | undefined): string[] {
  if (!mm) return [];
  const lines: string[] = [];
  if (mm.listenUrl?.trim()) lines.push(`Listen to the song: ${mm.listenUrl.trim()}`);
  if (mm.watchUrl?.trim()) lines.push(`Watch the music video: ${mm.watchUrl.trim()}`);
  if (mm.pdfUrl?.trim()) lines.push(`Download the PDF: ${mm.pdfUrl.trim()}`);
  return lines;
}

/**
 * Subject: Day 001 | Before the Beginning
 * Zero-padded global day number + original title. No promotional framing.
 */
export function buildDevotionEmailSubject(dayNumber: number, title: string): string {
  return `Day ${formatDayNumber(dayNumber)} | ${title.trim()}`;
}

/**
 * Editorial HTML + plain-text devotion email.
 * Complete original content preserved; never includes private journal entries.
 */
export function renderDevotionEmail(content: DevotionEmailContent): RenderedDevotionEmail {
  const dayLabel = `DAY ${formatDayNumber(content.dayNumber)}`;
  const partHeading = formatPartHeading(content.partNumber);
  const partTitle = content.partTitle?.trim() || null;
  const subject = buildDevotionEmailSubject(content.dayNumber, content.title);
  const previewText = buildPreviewText(content.thought);
  const { siteUrl, privacyUrl } = resolveSiteUrls(content);
  const greeting = content.firstName?.trim()
    ? `${content.firstName.trim()},`
    : null;

  const headerMeta = `
    <tr>
      <td align="center" class="os-email-pad" style="background-color:${C.eternity};padding:6px 36px 26px;">
        <p style="margin:0;font-family:${F.sans};font-size:11px;letter-spacing:0.18em;color:${C.ash};">${escapeHtml(OS_EMAIL_KICKER)}</p>
        ${
          partHeading
            ? `<p style="margin:14px 0 0;font-family:${F.display};font-size:12px;letter-spacing:0.22em;color:${C.ancientGold};">${escapeHtml(partHeading)}</p>`
            : ""
        }
        ${
          partTitle
            ? `<p style="margin:8px 0 0;font-family:${F.title};font-size:15px;letter-spacing:0.06em;color:${C.parchment};">${escapeHtml(partTitle)}</p>`
            : ""
        }
        <p style="margin:18px 0 0;font-family:${F.sans};font-size:11px;letter-spacing:0.2em;color:${C.ancientGold};">${escapeHtml(dayLabel)}</p>
        <p style="margin:10px 0 0;font-family:${F.title};font-size:26px;line-height:1.3;color:${C.parchment};">${escapeHtml(content.title)}</p>
      </td>
    </tr>`;

  const greetingRow = greeting
    ? `<tr><td class="os-email-pad" style="padding:28px 36px 0;font-family:${F.body};font-size:16px;color:${C.graphite};">${escapeHtml(greeting)}</td></tr>`
    : `<tr><td style="padding-top:18px;font-size:1px;line-height:1px;">&nbsp;</td></tr>`;

  const bodyHtml = `
    ${headerMeta}
    <tr><td style="background-color:${C.parchment};padding:0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${greetingRow}

        ${sectionLabelRow(ONE_STORY_SECTION_LABELS.lyrics)}
        <tr><td class="os-email-pad" style="padding:4px 36px 8px;">${lyricsHtml(content.lyrics)}</td></tr>

        ${goldDividerRow()}
        ${sectionLabelRow(ONE_STORY_SECTION_LABELS.thought)}
        <tr><td class="os-email-pad" style="padding:8px 40px 16px;">${thoughtHtml(content.thought)}</td></tr>
        ${goldDividerRow()}

        ${sectionLabelRow(ONE_STORY_SECTION_LABELS.scripture)}
        <tr><td class="os-email-pad" style="padding:4px 36px 8px;">${scriptureHtml(content.scripture)}</td></tr>

        ${sectionLabelRow(ONE_STORY_SECTION_LABELS.reflection)}
        <tr><td class="os-email-pad" style="padding:4px 36px 8px;">${bodyParagraphsHtml(content.reflection)}</td></tr>

        ${sectionLabelRow(ONE_STORY_SECTION_LABELS.response)}
        <tr><td class="os-email-pad" style="padding:4px 36px 8px;">${bodyParagraphsHtml(content.response)}</td></tr>

        ${goldDividerRow()}
        ${sectionLabelRow("MY RESPONSE")}
        <tr><td align="center" class="os-email-pad" style="padding:6px 36px 4px;font-family:${F.title};font-size:16px;line-height:1.55;color:${C.graphite};font-style:italic;">
          A space to reflect, wrestle, remember, and respond.
        </td></tr>
        <tr><td align="center" class="os-email-pad" style="padding:16px 36px 8px;">
          <a href="${escapeHtml(content.myResponseUrl)}" style="display:inline-block;background-color:${C.eternity};color:${C.parchment};text-decoration:none;padding:13px 22px;font-family:${F.sans};font-size:13px;letter-spacing:0.06em;border:1px solid ${C.ancientGold};" rel="noreferrer">Write My Response</a>
        </td></tr>
        <tr><td align="center" class="os-email-pad" style="padding:4px 36px 12px;font-family:${F.sans};font-size:12px;line-height:1.5;color:${C.ash};">
          Optional reader account on the website. Your private journal is never included in email.
        </td></tr>

        ${sectionLabelRow(ONE_STORY_SECTION_LABELS.prayer)}
        <tr><td class="os-email-pad" style="padding:4px 36px 20px;">${prayerHtml(content.prayer)}</td></tr>

        ${goldDividerRow()}
        <tr><td align="center" class="os-email-pad" style="padding:14px 36px 4px;font-family:${F.sans};font-size:13px;">
          <a href="${escapeHtml(content.devotionUrl)}" style="color:${C.earth};text-decoration:underline;" rel="noreferrer">Read this devotion on the website</a>
        </td></tr>
        ${multimediaLinksHtml(content.multimedia)}
        <tr><td style="padding-bottom:28px;font-size:1px;line-height:1px;">&nbsp;</td></tr>
      </table>
    </td></tr>`;

  const html = wrapOneStoryEmailShell({
    previewText,
    bodyHtml,
    footer: {
      kind: "devotion",
      siteUrl,
      privacyUrl,
      manageUrl: content.manageUrl,
      unsubscribeUrl: content.unsubscribeUrl,
      mailingAddress: content.mailingAddress ?? null,
    },
  });

  const mmPlain = multimediaLinksPlain(content.multimedia);
  const text = [
    "ONE STORY",
    OS_EMAIL_KICKER,
    partHeading ?? "",
    partTitle ?? "",
    dayLabel,
    content.title,
    "",
    ...(greeting ? [greeting, ""] : []),
    ONE_STORY_SECTION_LABELS.lyrics,
    paragraphsPlain(content.lyrics),
    "",
    ONE_STORY_SECTION_LABELS.thought,
    paragraphsPlain(content.thought),
    "",
    ONE_STORY_SECTION_LABELS.scripture,
    scripturePlain(content.scripture),
    "",
    ONE_STORY_SECTION_LABELS.reflection,
    paragraphsPlain(content.reflection),
    "",
    ONE_STORY_SECTION_LABELS.response,
    paragraphsPlain(content.response),
    "",
    "MY RESPONSE",
    "A space to reflect, wrestle, remember, and respond.",
    `Write My Response: ${content.myResponseUrl}`,
    "",
    ONE_STORY_SECTION_LABELS.prayer,
    paragraphsPlain(content.prayer),
    "",
    `Read on the website: ${content.devotionUrl}`,
    ...mmPlain,
    "",
    "You are receiving this because you confirmed a free daily ONE STORY devotion subscription.",
    `Manage Subscription: ${content.manageUrl}`,
    `Unsubscribe: ${content.unsubscribeUrl}`,
    `Website: ${siteUrl}`,
    `Privacy: ${privacyUrl}`,
    ...(content.mailingAddress?.trim() ? [content.mailingAddress.trim()] : []),
  ].join("\n");

  const estimatedHtmlBytes = Buffer.byteLength(html, "utf8");

  return {
    subject,
    previewText,
    html,
    text,
    estimatedHtmlBytes,
    approachesGmailClip: estimatedHtmlBytes >= OS_EMAIL_LAYOUT.gmailClipWarnBytes * 0.85,
  };
}

export function getConfiguredMailingAddress(): string | null {
  const raw = (process.env.ONE_STORY_MAILING_ADDRESS ?? "").trim();
  return raw || null;
}
