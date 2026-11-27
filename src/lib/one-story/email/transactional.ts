import {
  OS_EMAIL_COLORS as C,
  OS_EMAIL_FONTS as F,
} from "@/lib/one-story/email/brand";
import { escapeHtml } from "@/lib/one-story/email/escape";
import { wrapOneStoryEmailShell } from "@/lib/one-story/email/shell";

export type TransactionalEmailKind =
  | "subscription_confirm"
  | "subscription_manage"
  | "reader_magic_link"
  | "email_change_verify"
  | "email_change_notice"
  | "security_notice";

export type TransactionalEmailInput = {
  kind: TransactionalEmailKind;
  siteUrl: string;
  privacyUrl?: string;
  firstName?: string | null;
  actionUrl?: string;
  expiresLabel?: string;
  /** Extra body note for security notices (already safe plain text). */
  detail?: string;
};

export type RenderedTransactionalEmail = {
  subject: string;
  previewText: string;
  html: string;
  text: string;
};

function greeting(firstName?: string | null): string {
  const n = firstName?.trim();
  return n ? `${n},` : "Friend,";
}

function ctaButton(href: string, label: string): string {
  return `<tr><td align="center" style="padding:24px 36px 8px;">
    <a href="${escapeHtml(href)}" style="display:inline-block;background-color:${C.ancientGold};color:${C.eternity};text-decoration:none;padding:14px 22px;font-family:${F.sans};font-size:14px;letter-spacing:0.06em;" rel="noreferrer">${escapeHtml(label)}</a>
  </td></tr>`;
}

function bodyCopy(html: string): string {
  return `<tr><td style="padding:22px 36px 0;font-family:${F.body};font-size:16px;line-height:1.65;color:${C.bodyInk};text-align:center;">${html}</td></tr>`;
}

function titleRow(title: string): string {
  return `<tr><td align="center" style="background-color:${C.eternity};padding:8px 36px 24px;">
    <p style="margin:0;font-family:${F.title};font-size:22px;line-height:1.35;color:${C.parchment};">${escapeHtml(title)}</p>
  </td></tr>`;
}

/**
 * Shared visual identity for ONE STORY transactional messages.
 * Concise, purpose-focused — no devotion promotions in security emails.
 * Accounts (auth) vs journey (subscription) identities remain distinct at the From layer.
 */
export function renderTransactionalEmail(
  input: TransactionalEmailInput,
): RenderedTransactionalEmail {
  const siteUrl = input.siteUrl.replace(/\/$/, "") || "https://onestoryjourney.com";
  const privacyUrl = input.privacyUrl ?? `${siteUrl}/privacy`;
  const g = greeting(input.firstName);

  let subject = "ONE STORY";
  let previewText = "";
  let title = "";
  let body = "";
  let cta: string | null = null;
  let reason = "You received this message because of an action on your ONE STORY account or subscription.";
  let textLines: string[] = [];

  switch (input.kind) {
    case "subscription_confirm": {
      subject = "Confirm your ONE STORY daily journey";
      previewText = "Confirm your email to begin with Day 001.";
      title = "Begin your journey.";
      const nameLead = input.firstName?.trim()
        ? `${escapeHtml(input.firstName.trim())}, you're`
        : "You're";
      body = `${nameLead} one step away from beginning your journey through Scripture. Confirm your email below to receive your first ONE STORY devotion, beginning with Day 001.<br/><br/>This confirmation link expires in ${escapeHtml(input.expiresLabel?.trim() || "24 hours")} and can only be used once.`;
      cta = input.actionUrl ? ctaButton(input.actionUrl, "Confirm My Subscription") : null;
      reason =
        "You received this because someone requested a free daily ONE STORY devotion subscription with this address. Confirming does not create a reader account. If you did not request this, you can ignore this message.";
      textLines = [
        "ONE STORY",
        "",
        title,
        "",
        `${input.firstName?.trim() ? `${input.firstName.trim()}, you're` : "You're"} one step away from beginning your journey through Scripture. Confirm your email below to receive your first ONE STORY devotion, beginning with Day 001.`,
        "",
        `This confirmation link expires in ${input.expiresLabel?.trim() || "24 hours"} and can only be used once.`,
        input.actionUrl ? `\nConfirm My Subscription: ${input.actionUrl}` : "",
        "",
        "If you did not request this, ignore this email.",
      ];
      break;
    }
    case "subscription_manage": {
      subject = "Manage your ONE STORY subscription";
      previewText = "Open your subscription settings.";
      title = "Manage your subscription";
      body = `${escapeHtml(g)} use the secure link below to pause, resume, or update your daily devotion subscription.${
        input.expiresLabel
          ? ` This link expires in ${escapeHtml(input.expiresLabel)}.`
          : ""
      }`;
      cta = input.actionUrl ? ctaButton(input.actionUrl, "Manage subscription") : null;
      reason =
        "You received this because a subscription management link was requested for this address.";
      textLines = [
        "ONE STORY",
        "",
        title,
        "",
        `${g} open this link to manage your subscription.`,
        input.actionUrl ?? "",
        "",
        "If you did not request this, ignore this email.",
      ];
      break;
    }
    case "reader_magic_link": {
      subject = "Continue your ONE STORY journey";
      previewText = "A secure link to your personal reading space.";
      title = "Continue your journey";
      body = `A quiet space for your personal reading path.${
        input.expiresLabel
          ? ` This link expires in ${escapeHtml(input.expiresLabel)} and can be used once.`
          : ""
      }`;
      cta = input.actionUrl ? ctaButton(input.actionUrl, "Enter ONE STORY") : null;
      reason =
        "You received this because a sign-in link was requested for a ONE STORY reader account. Creating an account does not subscribe you to daily emails.";
      textLines = [
        "ONE STORY",
        "",
        title,
        "",
        `Open this secure link to enter your personal space${
          input.expiresLabel ? ` (expires in ${input.expiresLabel}, single use)` : ""
        }:`,
        input.actionUrl ?? "",
        "",
        "Reader accounts are free and optional.",
        "Published devotionals stay open without signing in.",
        "Creating an account does not subscribe you to daily emails.",
        "",
        "If you did not request this, ignore this email.",
      ];
      break;
    }
    case "email_change_verify": {
      subject = "Confirm your new ONE STORY email";
      previewText = "Verify this address to finish changing your email.";
      title = "Confirm your new email";
      body = `${escapeHtml(g)} confirm this address to finish updating your ONE STORY reader email.${
        input.expiresLabel
          ? ` This link expires in ${escapeHtml(input.expiresLabel)} and can be used once.`
          : ""
      }`;
      cta = input.actionUrl ? ctaButton(input.actionUrl, "Confirm email change") : null;
      reason =
        "You received this because an email change was started on a ONE STORY reader account.";
      textLines = [
        "ONE STORY",
        "",
        title,
        "",
        `${g} confirm this address to finish updating your reader email.`,
        input.actionUrl ?? "",
        "",
        "If you did not request this, ignore this email.",
      ];
      break;
    }
    case "email_change_notice": {
      subject = "Your ONE STORY email was changed";
      previewText = "A security notice about your reader account.";
      title = "Email address updated";
      body = `${escapeHtml(g)} the email on your ONE STORY reader account was changed. If you did not make this change, sign in from a trusted device when available and contact support through the publication website.`;
      reason =
        "Security notice: you received this because the email on your ONE STORY reader account changed.";
      textLines = [
        "ONE STORY",
        "",
        title,
        "",
        `${g} the email on your ONE STORY reader account was changed.`,
        "If you did not make this change, use the publication website for support.",
        input.detail ? `\n${input.detail}` : "",
      ];
      break;
    }
    case "security_notice": {
      subject = "ONE STORY security notice";
      previewText = "Important account security information.";
      title = "Security notice";
      body = `${escapeHtml(g)} ${escapeHtml(input.detail?.trim() || "There was an important update related to your ONE STORY reader account.")}`;
      reason =
        "Security notice: you received this because of a security-related event on your ONE STORY reader account.";
      textLines = [
        "ONE STORY",
        "",
        title,
        "",
        `${g} ${input.detail?.trim() || "There was an important update related to your ONE STORY reader account."}`,
        "",
        "This message does not promote subscriptions or devotionals.",
      ];
      break;
    }
  }

  const bodyHtml = `
    ${titleRow(title)}
    <tr><td style="background-color:${C.parchment};padding:0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${bodyCopy(body)}
        ${cta ?? ""}
        <tr><td style="padding:20px 36px 28px;font-family:${F.sans};font-size:12px;line-height:1.55;color:${C.ash};text-align:center;">
          If you did not request this, you can ignore this message.
        </td></tr>
      </table>
    </td></tr>`;

  const html = wrapOneStoryEmailShell({
    previewText,
    bodyHtml,
    footer: {
      kind: "transactional",
      siteUrl,
      privacyUrl,
      reason,
    },
  });

  const text = textLines.filter((l) => l !== undefined).join("\n").replace(/\n{3,}/g, "\n\n");

  return { subject, previewText, html, text };
}
