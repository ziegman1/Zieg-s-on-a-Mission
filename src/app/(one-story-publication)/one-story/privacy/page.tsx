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
            ONE STORY is a publication of Zieg&apos;s on a Mission. This page explains how the
            publication handles public reading and optional personal reader features. For general
            ministry website practices (including storefront orders and first-party site analytics on
            ziegsonamission.com), also see the{" "}
            <a href={zoamPrivacy} rel="noopener noreferrer">
              Zieg&apos;s on a Mission privacy policy
            </a>
            .
          </p>

          <h2>Information we may process</h2>
          <p>Depending on how you use ONE STORY, we may process:</p>
          <ul>
            <li>
              Technical request data needed to deliver pages (standard web server and hosting logs).
            </li>
            <li>
              Optional reader-account email and optional display name if you create a free reader
              account.
            </li>
            <li>Encrypted personal journal reflections you choose to save.</li>
            <li>
              Reading progress (including when a signed-in reader opens a day, and when you mark a day
              complete) and bookmarks you set.
            </li>
            <li>Session records that let you stay signed in and revoke devices.</li>
            <li>
              If you subscribe to daily emails: email address, optional first name, consent timestamps
              and wording, and delivery-position metadata needed to send the sequence starting at Day
              001.
            </li>
          </ul>
          <p>
            We do not require legal name, date of birth, telephone number, postal address, or
            demographic information for a reader account.
          </p>

          <h2>Purpose</h2>
          <p>
            Personal features exist so you can keep private reflections, resume your place in the
            narrative, and manage your own account. Published devotionals remain readable without an
            account.
          </p>

          <h2>Private journal ownership and access</h2>
          <p>
            Your journal entries belong to you. Only your authenticated ONE STORY reader session can
            load, edit, export, or delete them. We do not use journal content or reading behavior for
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

          <h2>Cookies and local preferences</h2>
          <p>
            ONE STORY uses an essential, host-only session cookie so a signed-in reader can stay
            signed in and revoke devices. A reading-size preference may be stored in your
            browser&apos;s local storage on this device only. We do not use marketing cookies on ONE
            STORY reading pages. If a part includes an embedded music video, your browser may
            communicate with YouTube (privacy-enhanced embed host) according to YouTube&apos;s terms.
          </p>

          <h2>Analytics</h2>
          <p>
            ONE STORY publication pages are built without the storefront first-party analytics
            collection used on the main Zieg&apos;s on a Mission website. Hosting and application
            logs may still record ordinary technical request data.
          </p>

          <h2>Authentication email delivery</h2>
          <p>
            Passwordless sign-in and email-change verification send short-lived links to the address
            you provide. Creating a reader account does not subscribe you to daily devotion emails.
          </p>

          <h2>Independent daily devotion subscriptions</h2>
          <p>
            When daily email subscriptions are available, you may subscribe with explicit,
            unchecked-by-default consent and double opt-in confirmation. The consent checkbox wording
            (version daily-v1) is: &ldquo;I would like to receive the daily ONE STORY devotional by
            email.&rdquo;
          </p>
          <p>
            Subscriptions are independent of reader accounts and are not merged into Zieg&apos;s on a
            Mission marketing, fundraising, commerce, or ministry mailing lists. Confirmation and
            daily messages (when delivery is active) are sent through the dedicated ONE STORY email
            configuration. You may pause, resume, or unsubscribe without creating a reader account.
            We keep consent and suppression records so we can honor unsubscribe and hard-bounce /
            complaint decisions. Devotional subscriptions are never used to enroll you in fundraising
            or marketing campaigns.
          </p>

          <h2>Reading progress and bookmarks</h2>
          <p>
            When you are signed in, opening a day may record that you opened it. Marking complete and
            saving bookmarks are actions you choose. Progress and bookmarks are tied to your reader
            account. Website reading progress does not advance or reset the email delivery cursor.
          </p>

          <h2>Data export</h2>
          <p>
            You may export your personal journal (PDF, Markdown, or JSON) and download a personal
            data package for your reader account (profile, journal plaintext for your entries,
            progress, bookmarks, and session summaries). Exports are generated for the signed-in
            reader only, returned as private download responses, and are not emailed as attachments
            or stored as permanent public links. Daily email subscriptions are managed separately;
            unsubscribing or exporting a reader account does not automatically cancel the other.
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
            limited data for a period required for reliability and security.
          </p>

          <h2>Service providers (ONE STORY)</h2>
          <p>
            Depending on features in use, ONE STORY may process data with: Vercel (hosting), Supabase
            (database and private media storage), and Resend (transactional and subscription email).
            We do not sell your personal information.
          </p>

          <h2>Children</h2>
          <p>
            ONE STORY is not directed to children under 13. We do not knowingly collect personal
            information from children under 13 for reader accounts or subscriptions.
          </p>

          <h2>International readers</h2>
          <p>
            If you access ONE STORY from outside the United States, your information may be processed
            in the United States by our service providers. Journal PDF exports use an embedded font
            with limited international glyph coverage; Markdown or JSON export preserves your text
            completely.
          </p>

          <h2>Host isolation</h2>
          <p>
            ONE STORY reader authentication is isolated from Zieg&apos;s on a Mission staff and
            customer sessions. The same email may exist in both systems without linking accounts or
            sharing permissions.
          </p>

          <h2>Contact</h2>
          <p>
            A dedicated privacy contact email and physical mailing address for ONE STORY have not yet
            been designated by the publisher. Until they are published here, privacy requests related
            to the broader ministry site may use the contact channels described in the{" "}
            <a href={zoamPrivacy} rel="noopener noreferrer">
              Zieg&apos;s on a Mission privacy policy
            </a>
            . No substitute ONE STORY address is invented on this page.
          </p>
        </article>

        <nav className="os-nav" aria-label="Privacy navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
