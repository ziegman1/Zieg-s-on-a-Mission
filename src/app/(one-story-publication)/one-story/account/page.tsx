import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OneStoryAccountPanel } from "@/components/one-story/one-story-account-panel";
import { OneStoryAgeGateShell } from "@/components/one-story/one-story-age-gate-shell";
import { OneStoryReaderAuthNav } from "@/components/one-story/one-story-reader-auth-nav";
import { isOneStoryAccountManagementEnabled } from "@/lib/one-story/account/config";
import { getReaderProfile } from "@/lib/one-story/account/profile";
import { listReaderSessions, touchSessionLastSeen } from "@/lib/one-story/account/sessions";
import { isOneStoryJourneyEnabled } from "@/lib/one-story/journey/config";
import { listPublishedCatalog } from "@/lib/one-story/journey/catalog";
import { authorizeOneStoryOwnerTesting } from "@/lib/one-story/owner-testing/authorize";
import { getReaderJournalConsentState } from "@/lib/one-story/privacy/journal-consent";
import { requireOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  oneStoryHomePath,
  oneStoryJourneyHref,
  oneStoryPrivacyHref,
  oneStorySignInHref,
} from "@/lib/one-story/site";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "My Account",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function OneStoryAccountPage() {
  const surface = await getOneStoryRequestSurface();
  if (!isOneStoryReaderAuthEnabled()) {
    redirect(oneStorySignInHref(surface));
  }

  const reader = await requireOneStoryReader(surface);

  if (!isOneStoryAccountManagementEnabled()) {
    const ownerAuthz = authorizeOneStoryOwnerTesting(reader);
    return (
      <div className={`one-story-root ${oneStoryFontVariables}`}>
        <div className="one-story-shell os-static-page">
          <header className="os-devotion-header">
            <p className="os-devotion-wordmark">ONE STORY</p>
            <h1 className="os-devotion-title">MY ACCOUNT</h1>
            <p className="os-empty-note" style={{ textAlign: "center" }}>
              Your journey. Your reflections.
            </p>
          </header>
          <div style={{ maxWidth: "36rem", margin: "0 auto", textAlign: "center" }}>
            <OneStoryReaderAuthNav
              surface={surface}
              email={reader.email}
              showOwnerTestingHub={ownerAuthz.ok}
            />
            <p className="os-empty-note" style={{ marginTop: "1.5rem" }}>
              Account management tools (profile, export, deletion) are prepared and remain
              disabled until owner activation. Your free reader account stays separate from any
              Zieg&apos;s on a Mission community or staff login.
            </p>
          </div>
          <nav className="os-nav" aria-label="Account navigation">
            <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
          </nav>
        </div>
      </div>
    );
  }

  await touchSessionLastSeen(reader.sessionId).catch(() => undefined);

  const ownerAuthz = authorizeOneStoryOwnerTesting(reader);
  const [profile, sessions, catalog, journalConsent] = await Promise.all([
    getReaderProfile({ readerId: reader.id }),
    listReaderSessions({
      readerId: reader.id,
      currentSessionId: reader.sessionId,
    }),
    listPublishedCatalog().catch(() => []),
    getReaderJournalConsentState(reader.id),
  ]);

  let effectiveCatalog = catalog;
  if (catalog.length === 0 && ownerAuthz.ok) {
    const { listOwnerTestingFixtureCatalog } = await import(
      "@/lib/one-story/owner-testing/fixture"
    );
    effectiveCatalog = await listOwnerTestingFixtureCatalog(reader);
  }

  const partMap = new Map<string, string>();
  for (const d of effectiveCatalog) {
    if (!partMap.has(d.partId)) {
      partMap.set(d.partId, `Part ${d.partNumber}: ${d.partTitle}`);
    }
  }
  const parts = [...partMap.entries()].map(([id, label]) => ({ id, label }));

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryAgeGateShell needsAgeEligibility={!reader.ageConfirmedAt}>
        <div style={{ padding: "0.75rem 1.25rem 0", textAlign: "center" }}>
          <OneStoryReaderAuthNav
            surface={surface}
            email={reader.email}
            showOwnerTestingHub={ownerAuthz.ok}
          />
        </div>
        <OneStoryAccountPanel
          email={profile?.email ?? reader.email}
          displayName={profile?.name ?? reader.name}
          createdAt={profile?.createdAt ?? new Date().toISOString()}
          sessions={sessions}
          parts={parts}
          journeyHref={
            isOneStoryJourneyEnabled() ? oneStoryJourneyHref(surface) : null
          }
          signInHref={oneStorySignInHref(surface)}
          privacyHref={oneStoryPrivacyHref(surface)}
          journalConsentActive={journalConsent.hasActiveConsent}
          journalConsentAt={journalConsent.consentAt}
        />
        <nav
          className="os-nav"
          aria-label="Account navigation"
          style={{ maxWidth: "40rem", margin: "0 auto", padding: "0 1.25rem 3rem" }}
        >
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </OneStoryAgeGateShell>
    </div>
  );
}
