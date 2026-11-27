import type { Metadata } from "next";
import Link from "next/link";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  getOneStorySeoOrigin,
  getZoamPublicOrigin,
  oneStoryHomePath,
  oneStoryPrivacyHref,
} from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export async function generateMetadata(): Promise<Metadata> {
  const origin = getOneStorySeoOrigin();
  const canonical = origin
    ? `${origin}/privacy`
    : `${getZoamPublicOrigin()}${oneStoryPrivacyHref("zoam")}`;
  return {
    title: "Privacy",
    description: "Privacy information for the ONE STORY publication.",
    alternates: { canonical },
    openGraph: {
      title: "Privacy | ONE STORY",
      description: "Privacy information for the ONE STORY publication.",
      url: canonical,
      siteName: "ONE STORY",
      type: "website",
    },
  };
}

/**
 * Draft publication privacy copy for owner review.
 * Personal account/journal features remain disabled in production until approved.
 */
export default async function OneStoryPrivacyPage() {
  const surface = await getOneStoryRequestSurface();
  const zoamPrivacy = `${getZoamPublicOrigin()}/privacy`;

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Privacy</h1>
        </header>

        <article className="os-privacy-prose">
          <p>
            ONE STORY is a publication of Zieg&apos;s on a Mission. This page describes how the
            publication handles public reading and optional personal reader features. For general
            ministry website practices, also see the{" "}
            <a href={zoamPrivacy} rel="noopener noreferrer">
              Zieg&apos;s on a Mission privacy policy
            </a>
            .
          </p>

          <h2>Information we collect</h2>
          <p>Depending on how you use ONE STORY, we may process:</p>
          <ul>
            <li>Technical request data needed to deliver pages (standard web server logs).</li>
            <li>
              Optional reader account email and optional display name when you create a free reader
              account.
            </li>
            <li>Encrypted personal journal reflections you choose to save.</li>
            <li>Reading progress and bookmarks you explicitly set.</li>
            <li>Session records that let you stay signed in and revoke devices.</li>
          </ul>
          <p>
            We do not require legal name, date of birth, telephone number, postal address, or
            demographic information for a reader account.
          </p>

          <h2>Purpose of collection</h2>
          <p>
            Personal features exist so you can keep private reflections, resume your place in the
            narrative, and manage your own account. Published devotionals remain readable without an
            account.
          </p>

          <h2>Private journal ownership and access</h2>
          <p>
            Your journal entries belong to you. Only your authenticated ONE STORY reader session can
            load, edit, export, or delete them. Journal content and reading behavior are not used for
            fundraising, marketing, advertising, or third-party profiling.
          </p>

          <h2>Server-side journal encryption</h2>
          <p>
            Journal text is encrypted at rest with server-side AES-256-GCM before storage. This is{" "}
            <strong style={{ fontWeight: 600 }}>not</strong> end-to-end encryption. Operators who
            hold application encryption keys and database access could technically decrypt entries.
            We design systems and processes to limit access, and we do not treat journal plaintext as
            analytics content.
          </p>

          <h2>Authentication email delivery</h2>
          <p>
            Passwordless sign-in and email-change verification send short-lived links to the address
            you provide. Creating a reader account does not subscribe you to daily devotion emails.
          </p>

          <h2>Independent daily devotion subscriptions</h2>
          <p>
            When enabled, you may subscribe to daily ONE STORY emails with explicit, unchecked-by-default
            consent and double opt-in confirmation. Subscriptions are independent of reader accounts
            and are not merged into Zieg&apos;s on a Mission marketing, fundraising, commerce, or
            ministry mailing lists. We collect email, optional first name, consent timestamps/wording,
            and delivery-position metadata needed to send the sequence starting at Day 001.
          </p>
          <p>
            Confirmation and (eventually) daily messages are sent through the dedicated ONE STORY
            Resend configuration. You may pause, resume, or unsubscribe without creating a reader
            account. We retain the minimum consent and suppression records needed to honor
            unsubscribe decisions. Devotional subscriptions are never used to enroll you in
            fundraising or marketing campaigns.
          </p>

          <h2>Reading progress and bookmarks</h2>
          <p>
            Progress and bookmarks are stored only when you take those actions. They are tied to your
            reader account and included in personal data export when that feature is enabled. Website
            reading progress does not advance or reset the email delivery cursor.
          </p>

          <h2>Data export</h2>
          <p>
            When account management is enabled, you may export your personal journal (PDF, Markdown,
            or JSON) and download a complete personal data package. Exports are generated for the
            signed-in reader only, returned as private download responses, and are not emailed as
            attachments or stored as permanent public links.
          </p>

          <h2>Account deletion</h2>
          <p>
            You may delete your ONE STORY reader account. Deletion removes reader-owned active
            records such as profile, journal entries, progress, bookmarks, sessions, and outstanding
            authentication challenges from the application database. It does not delete Zieg&apos;s
            on a Mission community or commerce accounts, other readers&apos; data, or publication
            content.
          </p>
          <p>
            Daily email subscriptions keep separate consent. Deleting a reader account does not
            cancel an independently consented subscription; unsubscribing does not delete a reader
            account. You control both explicitly.
          </p>

          <h2>Backup and retention limitations</h2>
          <p>
            Removal from the live application database does not guarantee immediate erasure from all
            infrastructure backups, operational logs, or disaster-recovery copies, which may retain
            limited data for a retention window required for reliability and security.
          </p>

          <h2>Host isolation</h2>
          <p>
            ONE STORY reader authentication is isolated from Zieg&apos;s on a Mission Auth.js staff
            and customer sessions. The same email may exist in both systems without linking accounts
            or sharing permissions.
          </p>

          <p className="os-privacy-draft-note">
            Draft for owner review before final publication. Personal reader, account, subscription,
            and daily-delivery features remain disabled in production until explicitly activated.
          </p>
        </article>

        <nav className="os-nav" aria-label="Privacy navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
