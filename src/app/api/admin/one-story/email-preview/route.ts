import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import { getDevotionById, listPartsForAdmin } from "@/lib/one-story/db";
import { buildDevotionEmailContentFromRecord } from "@/lib/one-story/email/build-from-devotion";
import { renderDevotionEmail } from "@/lib/one-story/email/devotion-email";
import {
  renderTransactionalEmail,
  type TransactionalEmailKind,
} from "@/lib/one-story/email/transactional";
import {
  previewOneStoryWelcomeEmail,
  welcomeEmailApproachesGmailClip,
} from "@/lib/one-story/email/welcome-email";
import { OS_EMAIL_PREVIEW_FICTIONAL } from "@/lib/one-story/email/brand";
import {
  absoluteOneStoryCanonicalDayUrl,
  absoluteOneStoryCanonicalEngagingUrl,
  getConfiguredOneStoryPublicOrigin,
} from "@/lib/one-story/site";
import { formatDayNumber } from "@/lib/one-story/day-url";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
};

const TX_KINDS = new Set<TransactionalEmailKind>([
  "subscription_confirm",
  "subscription_manage",
  "reader_magic_link",
  "email_change_verify",
  "email_change_notice",
  "security_notice",
]);

/**
 * Admin-only email design preview.
 * Never public. Never sends mail. Draft content stays inside authorized admin session.
 */
export async function GET(req: Request) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin required." }, { status: 401, headers: NO_STORE });
  }

  const url = new URL(req.url);
  const transactional = url.searchParams.get("transactional");
  const devotionId = url.searchParams.get("devotionId");
  const origin = getConfiguredOneStoryPublicOrigin() ?? "https://onestoryjourney.com";

  if (transactional) {
    if (transactional === "welcome") {
      const rendered = previewOneStoryWelcomeEmail({
        firstName: OS_EMAIL_PREVIEW_FICTIONAL.firstName,
        siteUrl: origin,
        guideUrl: absoluteOneStoryCanonicalEngagingUrl(),
        dayOneUrl: absoluteOneStoryCanonicalDayUrl(1),
        manageUrl: OS_EMAIL_PREVIEW_FICTIONAL.manageUrl,
        unsubscribeUrl: OS_EMAIL_PREVIEW_FICTIONAL.unsubscribeUrl,
      });
      return NextResponse.json(
        {
          kind: "transactional",
          label: "welcome",
          subject: rendered.subject,
          previewText: rendered.previewText,
          html: rendered.html,
          text: rendered.text,
          estimatedHtmlBytes: rendered.estimatedHtmlBytes,
          approachesGmailClip: welcomeEmailApproachesGmailClip(
            rendered.estimatedHtmlBytes,
          ),
        },
        { headers: NO_STORE },
      );
    }

    if (!TX_KINDS.has(transactional as TransactionalEmailKind)) {
      return NextResponse.json({ error: "Unknown transactional template." }, { status: 400, headers: NO_STORE });
    }
    const kind = transactional as TransactionalEmailKind;
    const rendered = renderTransactionalEmail({
      kind,
      siteUrl: origin,
      firstName: OS_EMAIL_PREVIEW_FICTIONAL.firstName,
      actionUrl: `${origin}/preview-nonfunctional-action`,
      expiresLabel: kind === "reader_magic_link" ? "20 minutes" : "24 hours",
      detail:
        kind === "security_notice"
          ? "A new sign-in was requested for your reader account. If this was not you, ignore unused links and contact support through the publication website."
          : undefined,
    });
    return NextResponse.json(
      {
        kind: "transactional",
        label: kind,
        subject: rendered.subject,
        previewText: rendered.previewText,
        html: rendered.html,
        text: rendered.text,
      },
      { headers: NO_STORE },
    );
  }

  if (!devotionId) {
    return NextResponse.json({ error: "devotionId or transactional required." }, { status: 400, headers: NO_STORE });
  }

  const devotion = await getDevotionById(devotionId);
  if (!devotion) {
    return NextResponse.json({ error: "Devotion not found." }, { status: 404, headers: NO_STORE });
  }

  const parts = await listPartsForAdmin();
  const part = parts.find((p) => p.id === devotion.partId) ?? null;
  const content = await buildDevotionEmailContentFromRecord({
    devotion,
    part,
    requirePublishedAssets: false,
  });
  const rendered = renderDevotionEmail(content);

  return NextResponse.json(
    {
      kind: "devotion",
      label: `Day ${formatDayNumber(devotion.dayNumber)} · ${devotion.title}`,
      subject: rendered.subject,
      previewText: rendered.previewText,
      html: rendered.html,
      text: rendered.text,
      estimatedHtmlBytes: rendered.estimatedHtmlBytes,
      approachesGmailClip: rendered.approachesGmailClip,
      draft: devotion.status !== "PUBLISHED",
    },
    { headers: NO_STORE },
  );
}
