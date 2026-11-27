import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin-auth";
import { OneStoryEmailPreviewClient } from "@/components/one-story/one-story-email-preview-client";
import { listDevotionsForAdmin, listPartsForAdmin } from "@/lib/one-story/db";
import { buildDevotionEmailContentFromRecord } from "@/lib/one-story/email/build-from-devotion";
import { renderDevotionEmail } from "@/lib/one-story/email/devotion-email";
import { auditPartDevotionEmailSizes } from "@/lib/one-story/email/size-audit";
import { formatDayNumber } from "@/lib/one-story/day-url";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Email design preview (admin)",
  robots: { index: false, follow: false, nocache: true },
};

const TX_OPTIONS = [
  { id: "welcome", label: "Welcome (Engaging with the Story)" },
  { id: "subscription_confirm", label: "Subscription confirmation" },
  { id: "subscription_manage", label: "Subscription management" },
  { id: "reader_magic_link", label: "Reader magic-link sign-in" },
  { id: "email_change_verify", label: "Email change verification" },
  { id: "email_change_notice", label: "Email change security notice" },
  { id: "security_notice", label: "Security notification" },
];

export default async function OneStoryEmailPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ devotionId?: string }>;
}) {
  const session = await requireAdminSession();
  if (!session) redirect("/admin/login");

  const { devotionId: rawId } = await searchParams;
  const [devotions, parts, sizeAudit] = await Promise.all([
    listDevotionsForAdmin(),
    listPartsForAdmin(),
    auditPartDevotionEmailSizes(1).catch(() => null),
  ]);

  const devotion =
    (rawId ? devotions.find((d) => d.id === rawId) : null) ??
    devotions.find((d) => d.dayNumber === 1) ??
    devotions[0] ??
    null;

  if (!devotion) {
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <h1 className="os-devotion-title">Email design preview</h1>
          <p>No devotionals found. Import Part I drafts before previewing.</p>
          <p>
            <Link href="/admin/one-story">← ONE STORY admin</Link>
          </p>
        </div>
      </div>
    );
  }

  const part = parts.find((p) => p.id === devotion.partId) ?? null;
  const content = await buildDevotionEmailContentFromRecord({
    devotion,
    part,
    requirePublishedAssets: false,
  });
  const rendered = renderDevotionEmail(content);

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page" style={{ maxWidth: 960 }}>
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Email design preview</h1>
        </header>
        <p style={{ textAlign: "center", marginBottom: "1rem" }}>
          <Link href="/admin/one-story/preview">Landing preview</Link>
          {" · "}
          <Link href="/admin/one-story/preview/delivery">Delivery preview</Link>
          {" · "}
          <Link href="/admin/one-story">Admin home</Link>
        </p>

        <OneStoryEmailPreviewClient
          devotionOptions={devotions.map((d) => ({
            id: d.id,
            dayNumber: d.dayNumber,
            title: d.title,
            status: d.status,
          }))}
          transactionalOptions={TX_OPTIONS}
          initial={{
            kind: "devotion",
            label: `Day ${formatDayNumber(devotion.dayNumber)} · ${devotion.title}`,
            subject: rendered.subject,
            previewText: rendered.previewText,
            html: rendered.html,
            text: rendered.text,
            estimatedHtmlBytes: rendered.estimatedHtmlBytes,
            approachesGmailClip: rendered.approachesGmailClip,
          }}
        />

        {sizeAudit ? (
          <section style={{ marginTop: "2.5rem", fontFamily: "system-ui,sans-serif" }}>
            <h2 style={{ fontSize: "1.15rem" }}>
              Part {sizeAudit.partNumber} HTML size audit ({sizeAudit.devotionCount} days)
            </h2>
            <p style={{ fontSize: "0.9rem", color: "#343638" }}>
              Gmail clip threshold ≈ {sizeAudit.clipThresholdBytes.toLocaleString()} bytes. Warn at{" "}
              {sizeAudit.warnThresholdBytes.toLocaleString()} bytes. Largest: Day{" "}
              {sizeAudit.maxDayNumber != null
                ? formatDayNumber(sizeAudit.maxDayNumber)
                : "—"}{" "}
              ({sizeAudit.maxHtmlBytes.toLocaleString()} bytes).
              {sizeAudit.clippedRiskDays.length
                ? ` Approaching threshold: ${sizeAudit.clippedRiskDays
                    .map((d) => formatDayNumber(d))
                    .join(", ")}.`
                : " No days approach the clip threshold."}
            </p>
            <p style={{ fontSize: "0.85rem" }}>
              Scripture translations observed:{" "}
              {sizeAudit.translationsSeen.length
                ? sizeAudit.translationsSeen.join(", ")
                : "none recorded on imported passages"}
            </p>
            <details>
              <summary style={{ cursor: "pointer" }}>Per-day sizes</summary>
              <ul style={{ fontSize: "0.85rem", lineHeight: 1.6 }}>
                {sizeAudit.rows.map((r) => (
                  <li key={r.dayNumber}>
                    Day {formatDayNumber(r.dayNumber)} · {r.title} · {r.htmlBytes.toLocaleString()}{" "}
                    bytes ({r.status})
                  </li>
                ))}
              </ul>
            </details>
          </section>
        ) : null}
      </div>
    </div>
  );
}
