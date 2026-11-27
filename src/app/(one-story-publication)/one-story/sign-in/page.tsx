import type { Metadata } from "next";
import Link from "next/link";
import { OneStoryReaderSignInForm } from "@/components/one-story/one-story-reader-sign-in-form";
import { getAuthorizedOneStoryReader } from "@/lib/one-story/reader-auth/authorize";
import { isOneStoryReaderAuthEnabled } from "@/lib/one-story/reader-auth/config";
import {
  oneStoryAccountHref,
  oneStorySignInCheckEmailHref,
} from "@/lib/one-story/reader-auth/paths";
import { getOneStoryRequestSurface } from "@/lib/one-story/request-surface";
import { oneStoryHomePath, oneStoryJourneyHref } from "@/lib/one-story/site";
import { oneStoryFontVariables } from "@/lib/one-story/fonts";
import "@/components/one-story/one-story.css";

export const metadata: Metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
  description: "Enter your personal ONE STORY space with a secure email link.",
};

export const dynamic = "force-dynamic";

export default async function OneStorySignInPage() {
  const surface = await getOneStoryRequestSurface();
  const enabled = isOneStoryReaderAuthEnabled();
  const reader = enabled ? await getAuthorizedOneStoryReader() : null;

  return (
    <div className={`one-story-root ${oneStoryFontVariables}`}>
      <div className="one-story-shell os-static-page">
        <header className="os-devotion-header">
          <p className="os-devotion-wordmark">ONE STORY</p>
          <h1 className="os-devotion-title">Enter your journey</h1>
        </header>

        {!enabled ? (
          <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
            <p className="os-empty-note">
              A free, optional reader space is being prepared — a quiet place for personal
              progress and private responses in a later phase.
            </p>
            <p className="os-empty-note" style={{ marginTop: "1rem" }}>
              Scripture and published devotionals remain freely readable without an account.
              Creating an account will never subscribe you to daily emails.
            </p>
          </div>
        ) : reader ? (
          <div style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto" }}>
            <p className="os-empty-note">You are signed in as {reader.email}.</p>
            <p style={{ marginTop: "1.25rem" }}>
              <Link href={oneStoryJourneyHref(surface)} className="os-cta">
                Open My Journey
              </Link>
            </p>
            <p style={{ marginTop: "1rem" }}>
              <Link href={oneStoryAccountHref(surface)} className="os-inline-home">
                Account
              </Link>
            </p>
          </div>
        ) : (
          <>
            <p
              className="os-empty-note"
              style={{ textAlign: "center", maxWidth: "36rem", margin: "0 auto 1.5rem" }}
            >
              Reader accounts are free and optional. We will email you a one-time link — no
              password. Published devotionals stay open without signing in, and creating an
              account does not subscribe you to daily emails. Personal journaling and progress
              features are forthcoming.
            </p>
            <OneStoryReaderSignInForm checkEmailHref={oneStorySignInCheckEmailHref(surface)} />
          </>
        )}

        <nav className="os-nav" aria-label="Sign-in navigation">
          <Link href={oneStoryHomePath(surface)}>← ONE STORY home</Link>
        </nav>
      </div>
    </div>
  );
}
