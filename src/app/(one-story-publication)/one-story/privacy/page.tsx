import type { Metadata } from "next";
import Link from "next/link";
import {
  ONE_STORY_AGE_ELIGIBILITY_WORDING,
  ONE_STORY_JOURNAL_CONSENT_WORDING,
  ONE_STORY_PRIVACY_REQUEST_SUBJECT,
  ONE_STORY_SUPPORT_EMAIL,
} from "@/lib/one-story/privacy/consent-copy";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  getOneStorySeoOrigin,
  getZoamPublicOrigin,
  oneStoryHomePath,
  oneStoryPrivacyHref,
} from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { ONE_STORY_CONSENT_WORDING } from "@/lib/one-story/subscriptions/consent-copy";
import "@/components/one-story/one-story.css";

const EFFECTIVE_DATE = "November 27, 2026";

export async function generateMetadata(): Promise<Metadata> {
  const origin = getOneStorySeoOrigin();
  const canonical = origin
    ? `${origin}/privacy`
    : `${getZoamPublicOrigin()}${oneStoryPrivacyHref("zoam")}`;
  return {
    title: "Privacy Policy",
    description: "Privacy Policy for the ONE STORY publication.",
    alternates: { canonical },
    openGraph: {
      title: "Privacy Policy | ONE STORY",
      description: "Privacy Policy for the ONE STORY publication.",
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
          <h1 className="os-devotion-title">Privacy Policy</h1>
          <p className="os-empty-note" style={{ textAlign: "center" }}>
            Effective {EFFECTIVE_DATE}
          </p>
        </header>

        <article className="os-privacy-prose">
          <h2>Who we are</h2>
          <p>
            ONE STORY is a publication of Zieg&apos;s on a Mission. This Privacy Policy explains how
            we handle information when you read devotionals, create an optional reader account, keep
            a personal journal, or subscribe to daily emails through ONE STORY.
          </p>
          <p>
            For general ministry website practices on ziegsonamission.com (including storefront
            orders and first-party site analytics on that host), also see the{" "}
            <a href={zoamPrivacy} rel="noopener noreferrer">
              Zieg&apos;s on a Mission privacy policy
            </a>
            .
          </p>

          <h2>Our commitment</h2>
          <p>
            We design ONE STORY so public devotionals remain freely readable without registration.
            When you choose personal features, we collect only what is needed to provide them. We do
            not sell personal information. We do not use journal content, reading behavior, or
            subscriber information for fundraising, advertising, or unrelated marketing. We do not
            engage in third-party behavioral profiling on the ONE STORY publication.
          </p>

          <h2>Public reading without registration</h2>
          <p>
            Anyone may read published ONE STORY devotionals without creating an account, confirming
            age, or accepting journal consent. Ordinary public reading does not require an
            eligibility confirmation.
          </p>

          <h2>Categories of personal information</h2>
          <p>Depending on how you use ONE STORY, we may process:</p>
          <ul>
            <li>
              Technical request data needed to deliver pages (ordinary web server and hosting logs).
            </li>
            <li>
              Reader-account email address and optional display name if you create a free reader
              account.
            </li>
            <li>
              Age-eligibility confirmation timestamp and policy version when you create or continue
              using a reader account or email subscription (we do not collect dates of birth or
              identity documents).
            </li>
            <li>
              Encrypted personal journal reflections you choose to save, plus journal-consent
              wording, version, and timestamps.
            </li>
            <li>
              Reading progress (including when a signed-in reader opens a day and when you mark a day
              complete) and bookmarks you set.
            </li>
            <li>Session records that let you stay signed in and revoke devices.</li>
            <li>
              If you subscribe to daily emails: email address, optional first name, subscription
              consent timestamps and wording, age-eligibility confirmation for the subscription, and
              delivery-position metadata needed to send the sequence.
            </li>
          </ul>
          <p>
            We do not require legal name, date of birth, telephone number, postal address, or
            demographic profiling information for a reader account.
          </p>

          <h2>Purposes and legal bases</h2>
          <p>We process personal information to:</p>
          <ul>
            <li>Deliver the public publication and keep the service secure and reliable.</li>
            <li>
              Provide optional reader accounts, sessions, progress, bookmarks, and account tools
              (contract / requested service; legitimate interest in security where applicable).
            </li>
            <li>
              Store personal journal entries only after your explicit consent, for the purpose of
              providing your private journal (consent; you may withdraw).
            </li>
            <li>
              Send daily devotion emails only after your explicit subscription consent and
              confirmation (consent; you may unsubscribe).
            </li>
            <li>
              Honor unsubscribe, suppression, access, correction, and deletion requests (legal
              obligation and legitimate interest).
            </li>
          </ul>
          <p>
            This Policy describes our practices. It does not by itself claim that every jurisdiction
            treats these bases identically, and technical safeguards alone do not equal legal
            certification under GDPR, COPPA, or similar laws.
          </p>

          <h2>Adult eligibility for accounts and subscriptions</h2>
          <p>
            Reader accounts, personal journals, and email subscriptions are restricted to individuals
            18 years of age or older. When you register or subscribe, or when an existing account has
            no recorded eligibility confirmation, we ask you to confirm:
          </p>
          <p>
            <em>&ldquo;{ONE_STORY_AGE_ELIGIBILITY_WORDING}&rdquo;</em>
          </p>
          <p>
            Confirmation is unchecked by default, enforced on our servers, and recorded with a
            timestamp and policy version. We do not invent eligibility records for existing users.
            After confirmation is recorded, we do not repeatedly require it for the same account.
            Public reading remains available without this confirmation.
          </p>

          <h2>Explicit journal consent and withdrawal</h2>
          <p>
            Before you first save a personal journal entry, we present a one-time consent step. The
            consent wording is:
          </p>
          <p>
            <em>&ldquo;{ONE_STORY_JOURNAL_CONSENT_WORDING}&rdquo;</em>
          </p>
          <p>
            We record the wording, version, and timestamp. Journal consent is independent of account
            eligibility and email subscription consent. You do not need journal consent to read
            devotionals, keep an account, bookmark days, or receive emails.
          </p>
          <p>
            You may withdraw journal consent in account settings. Before confirmation, we explain
            that withdrawal stops new journal saves. You may export or delete existing entries.
            After withdrawal, we stop further journal processing except as needed to fulfill
            deletion or export you request, or for security or legal obligations. We do not silently
            assign consent to existing users.
          </p>

          <h2>Journal ownership and access</h2>
          <p>
            Your journal entries belong to you. Only your authenticated ONE STORY reader session can
            load, edit, export, or delete them through the product interfaces. Journal content is
            never exposed in analytics events, email messages, or administrative dashboards.
          </p>

          <h2>Server-side encryption and its limitations</h2>
          <p>
            Journal text is encrypted at rest with AES-256-GCM before storage. This is{" "}
            <strong style={{ fontWeight: 600 }}>server-side encryption</strong>, not end-to-end
            encryption. Authorized infrastructure operators who hold application encryption keys and
            database access could technically decrypt entries. We design systems and processes to
            limit access, and we do not treat journal plaintext as analytics content.
          </p>

          <h2>Independent daily devotion subscriptions</h2>
          <p>
            Email subscriptions are independent of reader accounts. Creating an account does not
            subscribe you to daily emails. Subscribing does not create a reader account. Deleting an
            account does not cancel a subscription; unsubscribing does not delete an account.
          </p>
          <p>
            Subscription consent (version daily-v1) uses the wording: &ldquo;
            {ONE_STORY_CONSENT_WORDING}&rdquo; Age eligibility remains a separate confirmation.
            Subscriptions are not merged into Zieg&apos;s on a Mission marketing, fundraising,
            commerce, or ministry mailing lists.
          </p>

          <h2>Authentication and sessions</h2>
          <p>
            Reader sign-in is passwordless. We email a short-lived link to the address you provide.
            Sessions use an essential, host-only cookie so you can stay signed in and revoke devices.
            ONE STORY reader authentication is isolated from Zieg&apos;s on a Mission staff and
            customer sessions. The same email may exist in both systems without linking accounts or
            sharing permissions.
          </p>

          <h2>Cookies, local preferences, and analytics</h2>
          <p>
            ONE STORY uses an essential session cookie for signed-in readers. A reading-size
            preference may be stored in your browser&apos;s local storage on this device only. We do
            not use advertising cookies, fingerprinting, or cross-site tracking on ONE STORY
            publication pages.
          </p>
          <p>
            ONE STORY publication pages do not load the storefront first-party analytics collection
            used on the main Zieg&apos;s on a Mission website, and they do not load ministry
            advertising or behavioral tracking scripts. Hosting and application logs may still record
            ordinary technical request data needed to operate the service. We do not include journal
            text, account email addresses, authentication tokens, or sensitive reading activity in
            analytics events.
          </p>
          <p>
            Because ONE STORY retains only essential operational monitoring (and does not run
            nonessential behavioral analytics on this host), we do not present a cookie consent banner
            on ONE STORY solely for those essential functions. If that posture changes, we will update
            this Policy and any required consent mechanism.
          </p>

          <h2>Infrastructure and service providers</h2>
          <p>
            Depending on features in use, ONE STORY may process data with Vercel (hosting), Supabase
            (database and private media storage), and Resend (transactional and subscription email).
            Open and click tracking are disabled for ONE STORY messages on the dedicated ONE STORY
            sending configuration, without changing unrelated ministry email settings.
          </p>

          <h2>Third-party media</h2>
          <p>
            If a part includes an embedded music video, ONE STORY uses a click-to-load player and a
            privacy-enhanced YouTube embed host. Your browser communicates with YouTube only after
            you choose to load the video, according to YouTube&apos;s terms.
          </p>

          <h2>International transfers</h2>
          <p>
            If you access ONE STORY from outside the United States, your information may be processed
            in the United States by our service providers. Where required, we rely on appropriate
            contractual and organizational safeguards with those providers.
          </p>

          <h2>Access, correction, portability, and deletion</h2>
          <p>
            Signed-in readers may update an optional display name, manage sessions, export journal
            content (PDF, Markdown, or JSON), download a personal data package, and delete their
            reader account through account tools when those tools are available. You may also email{" "}
            <a href={`mailto:${ONE_STORY_SUPPORT_EMAIL}?subject=${encodeURIComponent(ONE_STORY_PRIVACY_REQUEST_SUBJECT)}`}>
              {ONE_STORY_SUPPORT_EMAIL}
            </a>{" "}
            for privacy or personal-data requests. Please use the subject line &ldquo;
            {ONE_STORY_PRIVACY_REQUEST_SUBJECT}&rdquo; so we can prioritize your message. We may need
            to verify that the request comes from the account holder before disclosing or deleting
            personal data.
          </p>

          <h2>Retention and backups</h2>
          <p>
            We retain account and subscription records while needed to provide the service and honor
            legal obligations (including suppression records so we can respect unsubscribe and
            complaint decisions). Removal from the live application database does not guarantee
            immediate erasure from all infrastructure backups, operational logs, or disaster-recovery
            copies, which may retain limited data for a period required for reliability and security.
          </p>

          <h2>Your rights and complaints</h2>
          <p>
            Depending on where you live, you may have rights to access, correct, delete, or obtain a
            copy of personal information, to withdraw consent, and to lodge a complaint with a
            supervisory authority. Contact us at the support address below. We will respond according
            to applicable law.
          </p>

          <h2>Children</h2>
          <p>
            Public devotionals may be read by all ages. Reader accounts, personal journals, and email
            subscriptions are for adults 18 and older. We do not knowingly create reader accounts or
            subscriptions for anyone under 18. If we learn that an underage account or subscription
            exists, we will disable personal features and delete associated personal data in line
            with our internal underage-account procedure.
          </p>

          <h2>Contact</h2>
          <p>
            For general inquiries, reader feedback, technical or account assistance, and privacy or
            personal-data requests, email{" "}
            <a href={`mailto:${ONE_STORY_SUPPORT_EMAIL}`}>
              {ONE_STORY_SUPPORT_EMAIL}
            </a>
            . For privacy-related inquiries, please use the subject line &ldquo;
            {ONE_STORY_PRIVACY_REQUEST_SUBJECT}&rdquo; (
            <a
              href={`mailto:${ONE_STORY_SUPPORT_EMAIL}?subject=${encodeURIComponent(ONE_STORY_PRIVACY_REQUEST_SUBJECT)}`}
            >
              open a privacy request
            </a>
            ).
          </p>
          <p>
            Automated ONE STORY messages use Reply-To {ONE_STORY_SUPPORT_EMAIL}. Transactional and
            subscription mail is sent from ONE STORY &lt;journey@onestoryjourney.com&gt; or ONE STORY
            Accounts &lt;accounts@onestoryjourney.com&gt;.
          </p>
          <p>
            A physical mailing address for publication contact and email footers is published only
            when the ministry owner authorizes a specific address for ONE STORY. Until that
            authorization is recorded in the publication configuration, email footers omit a
            physical address rather than inventing one. Do not use a personal residential address
            that has not been authorized for this purpose.
          </p>

          <h2>Effective date</h2>
          <p>This Privacy Policy is effective {EFFECTIVE_DATE}.</p>
        </article>

        <nav className="os-nav" aria-label="Privacy navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
