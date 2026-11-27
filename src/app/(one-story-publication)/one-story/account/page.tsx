import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OneStoryAccountPanel } from "@/components/one-story/one-story-account-panel";
import { isOneStoryAccountManagementEnabled } from "@/lib/one-story/account/config";
import { getReaderProfile } from "@/lib/one-story/account/profile";
import { listReaderSessions } from "@/lib/one-story/account/sessions";
import { OneStoryReaderSignOutButton } from "@/components/one-story/one-story-reader-sign-out-button";
import { requireOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import { listPublishedCatalog } from "@/lib/one-story/journey/catalog";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import {
  oneStoryHomePath,
  oneStoryJourneyHref,
  oneStoryPrivacyHref,
  oneStorySignInHref,
} from "@/lib/one-story/site";
import { touchSessionLastSeen } from "@/lib/one-story/account/sessions";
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
            <p className="os-empty-note">Signed in as</p>
            <p style={{ fontSize: "1.15rem", marginTop: "0.35rem" }}>{reader.email}</p>
            <p className="os-empty-note" style={{ marginTop: "1.5rem" }}>
              Account management tools (profile, export, deletion) are prepared and remain
              disabled until owner activation. Your free reader account stays separate from any
              Zieg&apos;s on a Mission community or staff login.
            </p>
            <p style={{ marginTop: "1.5rem" }}>
              <Link href={oneStoryJourneyHref(surface)} className="os-cta">
                Open My Journey
              </Link>
            </p>
            <div style={{ marginTop: "1.25rem" }}>
              <OneStoryReaderSignOutButton signInHref={oneStorySignInHref(surface)} />
            </div>
          </div>
          <nav className="os-nav" aria-label="Account navigation">
            <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
          </nav>
        </div>
      </div>
    );
  }

  await touchSessionLastSeen(reader.sessionId).catch(() => undefined);

  const [profile, sessions, catalog] = await Promise.all([
    getReaderProfile({ readerId: reader.id }),
    listReaderSessions({
      readerId: reader.id,
      currentSessionId: reader.sessionId,
    }),
    listPublishedCatalog().catch(() => []),
  ]);

  const partMap = new Map<string, string>();
  for (const d of catalog) {
    if (!partMap.has(d.partId)) {
      partMap.set(d.partId, `Part ${d.partNumber}: ${d.partTitle}`);
    }
  }
  const parts = [...partMap.entries()].map(([id, label]) => ({ id, label }));

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <OneStoryAccountPanel
        email={profile?.email ?? reader.email}
        displayName={profile?.name ?? reader.name}
        createdAt={profile?.createdAt ?? new Date().toISOString()}
        sessions={sessions}
        parts={parts}
        journeyHref={oneStoryJourneyHref(surface)}
        signInHref={oneStorySignInHref(surface)}
        privacyHref={oneStoryPrivacyHref(surface)}
      />
      <nav className="os-nav" aria-label="Account navigation" style={{ maxWidth: "40rem", margin: "0 auto", padding: "0 1.25rem 3rem" }}>
        <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
      </nav>
    </div>
  );
}
