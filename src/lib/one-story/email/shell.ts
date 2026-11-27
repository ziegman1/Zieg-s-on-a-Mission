import {
  OS_EMAIL_COLORS as C,
  OS_EMAIL_CONFIRMED_SUBSCRIBER_REASON,
  OS_EMAIL_FONTS as F,
  OS_EMAIL_LAYOUT,
  OS_EMAIL_TAGLINE,
} from "@/lib/one-story/email/brand";
import { escapeHtml } from "@/lib/one-story/email/escape";
import {
  ONE_STORY_BSB_ATTRIBUTION_SHORT,
  ONE_STORY_BSB_HOME_URL,
} from "@/lib/one-story/scripture-attribution";

export type EmailShellOptions = {
  /** Hidden preheader for inbox preview (devotion thought, or short transactional blurb). */
  previewText?: string;
  /** Inner HTML rows (already escaped content). */
  bodyHtml: string;
  /** Footer variant. */
  footer: DevotionEmailFooter | TransactionalEmailFooter;
  /**
   * When true, omit the chrome wordmark (body already opens with brand chrome).
   * Used by the welcome email to avoid a duplicate ONE STORY mark.
   */
  omitChromeHeader?: boolean;
};

export type DevotionEmailFooter = {
  kind: "devotion";
  siteUrl: string;
  privacyUrl: string;
  manageUrl: string;
  unsubscribeUrl: string;
  /** Physical mailing address when provided by owner — never invented. */
  mailingAddress?: string | null;
};

export type TransactionalEmailFooter = {
  kind: "transactional";
  siteUrl: string;
  privacyUrl?: string;
  /** Optional note under the tagline (e.g. why they received this). */
  reason?: string;
};

function preheaderBlock(previewText?: string): string {
  if (!previewText?.trim()) return "";
  const t = escapeHtml(previewText.trim());
  return `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${t}</div>
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">
    ${"&nbsp;&zwnj;".repeat(30)}
  </div>`;
}

function chromeHeader(): string {
  return `
    <tr>
      <td align="center" style="background-color:${C.eternity};padding:28px 28px 22px;border-bottom:1px solid ${C.goldMuted};">
        <p style="margin:0;font-family:${F.display};font-size:13px;letter-spacing:0.32em;color:${C.ancientGold};text-transform:uppercase;">ONE STORY</p>
      </td>
    </tr>`;
}

function devotionFooter(f: DevotionEmailFooter): string {
  const siteHost = f.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const address = f.mailingAddress?.trim()
    ? `<p style="margin:14px 0 0;font-family:${F.sans};font-size:11px;line-height:1.5;color:${C.parchmentMuted};">${escapeHtml(f.mailingAddress.trim())}</p>`
    : "";
  return `
    <tr>
      <td align="center" style="background-color:${C.eternity};padding:28px 28px 32px;border-top:1px solid ${C.goldMuted};">
        <p style="margin:0;font-family:${F.display};font-size:12px;letter-spacing:0.28em;color:${C.ancientGold};">ONE STORY</p>
        <p style="margin:10px 0 0;font-family:${F.title};font-size:14px;font-style:italic;color:${C.parchmentSoft};">${OS_EMAIL_TAGLINE}</p>
        <p style="margin:18px 0 0;font-family:${F.sans};font-size:12px;line-height:1.55;color:${C.parchmentMuted};max-width:460px;">
          ${escapeHtml(OS_EMAIL_CONFIRMED_SUBSCRIBER_REASON)}
        </p>
        <p style="margin:14px 0 0;font-family:${F.sans};font-size:10px;line-height:1.5;color:${C.parchmentMuted};max-width:480px;">
          ${escapeHtml(ONE_STORY_BSB_ATTRIBUTION_SHORT)}
          <a href="${escapeHtml(ONE_STORY_BSB_HOME_URL)}" style="color:${C.ancientGold};text-decoration:underline;" rel="noreferrer">berean.bible</a>
        </p>
        <p class="os-email-footer-nav" style="margin:18px 0 0;font-family:${F.sans};font-size:12px;line-height:1.9;">
          <a href="${escapeHtml(f.manageUrl)}" style="color:${C.ancientGold};text-decoration:underline;" rel="noreferrer">Manage Subscription</a>
          <span class="os-email-footer-sep" style="color:${C.parchmentMuted};">&nbsp;&nbsp;·&nbsp;&nbsp;</span>
          <a href="${escapeHtml(f.unsubscribeUrl)}" style="color:${C.ancientGold};text-decoration:underline;" rel="noreferrer">Unsubscribe</a>
          <span class="os-email-footer-sep" style="color:${C.parchmentMuted};">&nbsp;&nbsp;·&nbsp;&nbsp;</span>
          <a href="${escapeHtml(f.siteUrl)}" style="color:${C.ancientGold};text-decoration:underline;" rel="noreferrer">${escapeHtml(siteHost)}</a>
          <span class="os-email-footer-sep" style="color:${C.parchmentMuted};">&nbsp;&nbsp;·&nbsp;&nbsp;</span>
          <a href="${escapeHtml(f.privacyUrl)}" style="color:${C.ancientGold};text-decoration:underline;" rel="noreferrer">Privacy</a>
        </p>
        ${address}
      </td>
    </tr>`;
}

function transactionalFooter(f: TransactionalEmailFooter): string {
  const siteHost = f.siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const reason = f.reason?.trim()
    ? `<p style="margin:16px 0 0;font-family:${F.sans};font-size:12px;line-height:1.55;color:${C.parchmentMuted};">${escapeHtml(f.reason.trim())}</p>`
    : "";
  const privacy = f.privacyUrl
    ? `<span class="os-email-footer-sep" style="color:${C.parchmentMuted};">&nbsp;&nbsp;·&nbsp;&nbsp;</span><a href="${escapeHtml(f.privacyUrl)}" style="color:${C.ancientGold};text-decoration:underline;" rel="noreferrer">Privacy</a>`
    : "";
  return `
    <tr>
      <td align="center" style="background-color:${C.eternity};padding:24px 28px 28px;border-top:1px solid ${C.goldMuted};">
        <p style="margin:0;font-family:${F.display};font-size:11px;letter-spacing:0.28em;color:${C.ancientGold};">ONE STORY</p>
        <p style="margin:8px 0 0;font-family:${F.title};font-size:13px;font-style:italic;color:${C.parchmentSoft};">${OS_EMAIL_TAGLINE}</p>
        ${reason}
        <p class="os-email-footer-nav" style="margin:14px 0 0;font-family:${F.sans};font-size:12px;line-height:1.9;">
          <a href="${escapeHtml(f.siteUrl)}" style="color:${C.ancientGold};text-decoration:underline;" rel="noreferrer">${escapeHtml(siteHost)}</a>
          ${privacy}
        </p>
      </td>
    </tr>`;
}

/**
 * Shared ONE STORY email chrome: eternity header/footer, parchment reading column.
 * Table-based, inline CSS, no external stylesheets or required web fonts.
 */
export function wrapOneStoryEmailShell(options: EmailShellOptions): string {
  const footerHtml =
    options.footer.kind === "devotion"
      ? devotionFooter(options.footer)
      : transactionalFooter(options.footer);
  const headerHtml = options.omitChromeHeader ? "" : chromeHeader();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <meta name="color-scheme" content="light only"/>
  <meta name="supported-color-schemes" content="light only"/>
  <title>ONE STORY</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td { font-family: Georgia, 'Times New Roman', serif !important; }
  </style>
  <![endif]-->
  <style type="text/css">
    :root { color-scheme: light only; supported-color-schemes: light only; }
    @media only screen and (max-width: 640px) {
      .os-email-col { width: 100% !important; }
      .os-email-pad { padding-left: 20px !important; padding-right: 20px !important; }
      .os-email-thought { font-size: 20px !important; line-height: 1.45 !important; font-weight: 700 !important; }
      .os-email-body { font-size: 17px !important; line-height: 1.7 !important; }
      .os-email-scripture { font-size: 17px !important; line-height: 1.7 !important; }
      .os-email-lyrics { font-size: 17px !important; line-height: 1.65 !important; }
      .os-email-footer-nav a { display: block !important; margin: 0 0 8px !important; }
      .os-email-footer-sep { display: none !important; }
      .os-email-secondary-nav a { display: block !important; margin: 0 0 10px !important; }
      .os-email-secondary-sep { display: none !important; }
    }
    @media only screen and (max-width: 390px) {
      .os-email-pad { padding-left: 16px !important; padding-right: 16px !important; }
      .os-email-thought { font-size: 19px !important; }
    }
    @media only screen and (max-width: 320px) {
      .os-email-pad { padding-left: 12px !important; padding-right: 12px !important; }
      .os-email-body, .os-email-scripture { font-size: 16px !important; line-height: 1.65 !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${C.eternity};color:${C.bodyInk};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
  ${preheaderBlock(options.previewText)}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${C.eternity};margin:0;padding:0;width:100%;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" class="os-email-col" width="${OS_EMAIL_LAYOUT.maxWidthPx}" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${OS_EMAIL_LAYOUT.maxWidthPx}px;background-color:${C.parchment};border:1px solid ${C.goldMuted};">
          ${headerHtml}
          ${options.bodyHtml}
          ${footerHtml}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function goldDividerRow(): string {
  return `<tr><td style="padding:8px 36px 4px;" class="os-email-pad"><div style="height:1px;background-color:${C.goldMuted};line-height:1px;font-size:1px;">&nbsp;</div></td></tr>`;
}

export function sectionLabelRow(label: string): string {
  return `<tr><td align="center" class="os-email-pad" style="padding:28px 36px 10px;font-family:${F.sans};font-size:11px;letter-spacing:0.2em;color:${C.earth};text-transform:uppercase;">${escapeHtml(label)}</td></tr>`;
}
